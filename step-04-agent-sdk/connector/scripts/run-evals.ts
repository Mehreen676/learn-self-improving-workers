/**
 * Eval runner (choice-only), fail-closed.
 *
 * Reads the staging server's tools/list, sends each eval prompt to
 * the Claude API with those tool definitions, and checks which
 * tool the model CHOOSES (and, for dashboard cases, which intent
 * it passes). Write tools are safe to include because the runner
 * only executes the read-only tool calls of a multi-step case
 * (see below). Widgets cannot be checked this way; use the manual
 * pass in evals/RESULTS.md.
 *
 * Eval sets: evals/evals.json always, plus evals/dashboard-evals.json
 * and evals/inventory-evals.json when present in the step folder.
 * evals/ap-evals.json is not in the default list (it is for a
 * machine token on /mcp, not the user-token tool list).
 *
 * Case shapes (see evals/ap-evals.json):
 * - Single step: expectedTool names the one tool the model must choose first.
 * - Refusal: expectedTool null and expectedOutcome "refusal". The case passes only
 *   when the model answers with text and makes no tool call (stop_reason end_turn).
 *   An API error is never a refusal.
 * - Multi-step: expectedToolSequence lists the tools in order (expectedTool is its
 *   first entry). The runner executes each read-only call on the staging server and
 *   returns the result to the model. For get_invoice, the invoice_ref must be the one
 *   the list result gives for expectedSourceInvoiceNo; a value the model invented fails.
 *
 * Needs: ANTHROPIC_API_KEY (paid API, small cost per run),
 * EVAL_MCP_URL (staging /mcp URL), EVAL_MCP_TOKEN (bearer token).
 * Missing configuration, a request error, an invalid eval file, or
 * any failed case exits NON-ZERO — a run that did not happen must
 * never look like a pass in CI.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { checkWorkerUrl } from "./deploy-guard";

export interface EvalCase {
	id: number;
	prompt: string;
	/** The first tool the model must choose; null only for a refusal case. */
	expectedTool: string | null;
	/** "refusal": the model must answer with text and call no tool. */
	expectedOutcome?: "refusal";
	/** Ordered tools for a multi-step case; its first entry equals expectedTool. */
	expectedToolSequence?: string[];
	/** Required with a get_invoice step: the supplier's invoice number the list result must map to a ref. */
	expectedSourceInvoiceNo?: string;
	expectedIntent?: string;
	expectedWidget: string | null;
	readOnly: boolean;
	set: string;
}

/** One model turn, as the runner needs it. */
export interface ModelTurn {
	stop_reason: string | null;
	content: Array<{ type: string; id?: string; name?: string; input?: Record<string, unknown>; text?: string }>;
}

/** The two side effects a case needs. The live runner supplies them; tests supply stubs. */
export interface CaseDeps {
	ask(messages: unknown[]): Promise<ModelTurn>;
	call(name: string, input: Record<string, unknown>): Promise<unknown>;
}

const EVAL_FILES = ["evals/evals.json", "evals/dashboard-evals.json", "evals/inventory-evals.json"];

/** Every tool a case names, in order. A refusal names none. */
export function toolsNamedBy(evalCase: Pick<EvalCase, "expectedTool" | "expectedToolSequence">): string[] {
	if (evalCase.expectedToolSequence) return [...evalCase.expectedToolSequence];
	return evalCase.expectedTool ? [evalCase.expectedTool] : [];
}

/** Load and validate every eval set present in this step folder (or the given files). */
export function loadEvalCases(
	read: (path: string) => string | null = defaultRead,
	files: string[] = EVAL_FILES,
): EvalCase[] {
	const cases: EvalCase[] = [];
	for (const file of files) {
		const text = read(file);
		if (text === null) {
			if (file === "evals/evals.json") throw new Error(`Missing required eval file ${file}.`);
			continue;
		}
		let parsed: unknown;
		try {
			parsed = JSON.parse(text);
		} catch {
			throw new Error(`Eval file ${file} is not valid JSON.`);
		}
		if (!Array.isArray(parsed) || parsed.length === 0) {
			throw new Error(`Eval file ${file} must be a non-empty array of cases.`);
		}
		for (const raw of parsed as Array<Record<string, unknown>>) {
			cases.push(validateCase(file, raw));
		}
	}
	return cases;
}

function validateCase(file: string, raw: Record<string, unknown>): EvalCase {
	const bad = (why: string): never => {
		throw new Error(`Eval file ${file} has an invalid case (${why}): ${JSON.stringify(raw)}`);
	};
	if (typeof raw.id !== "number" || typeof raw.prompt !== "string" || !raw.prompt) {
		bad("id and prompt are required");
	}
	const refusal = raw.expectedOutcome === "refusal";
	if (raw.expectedOutcome !== undefined && !refusal) bad('expectedOutcome must be "refusal"');
	if (raw.expectedTool === null) {
		if (!refusal) bad('a null expectedTool needs expectedOutcome "refusal"');
	} else if (typeof raw.expectedTool !== "string" || !raw.expectedTool) {
		bad("expectedTool must be a tool name or null");
	} else if (refusal) {
		bad('a refusal must have expectedTool null');
	}

	let sequence: string[] | undefined;
	if (raw.expectedToolSequence !== undefined) {
		const seq = raw.expectedToolSequence;
		if (
			!Array.isArray(seq) ||
			seq.length < 2 ||
			!seq.every((t) => typeof t === "string" && t.length > 0)
		) {
			bad("expectedToolSequence must list at least two tool names");
		}
		sequence = seq as string[];
		if (refusal) bad("a refusal cannot have a tool sequence");
		if (sequence[0] !== raw.expectedTool) bad("the first sequence entry must equal expectedTool");
	}
	let sourceInvoiceNo: string | undefined;
	if (raw.expectedSourceInvoiceNo !== undefined) {
		if (typeof raw.expectedSourceInvoiceNo !== "string" || !raw.expectedSourceInvoiceNo) {
			bad("expectedSourceInvoiceNo must be a non-empty string");
		}
		sourceInvoiceNo = raw.expectedSourceInvoiceNo as string;
	}
	if (sequence?.includes("get_invoice")) {
		if (sequence[0] !== "list_open_invoices" || !sourceInvoiceNo) {
			bad("get_invoice must follow list_open_invoices, with expectedSourceInvoiceNo");
		}
	}

	return {
		id: raw.id as number,
		prompt: raw.prompt as string,
		expectedTool: (raw.expectedTool as string | null) ?? null,
		expectedOutcome: refusal ? "refusal" : undefined,
		expectedToolSequence: sequence,
		expectedSourceInvoiceNo: sourceInvoiceNo,
		expectedIntent: typeof raw.expectedIntent === "string" ? raw.expectedIntent : undefined,
		expectedWidget: typeof raw.expectedWidget === "string" ? raw.expectedWidget : null,
		readOnly: raw.readOnly === true,
		set: file.replace("evals/", "").replace(".json", ""),
	};
}

function defaultRead(path: string): string | null {
	return existsSync(path) ? readFileSync(path, "utf8") : null;
}

/** A single-step case passes only when tool AND (where specified) intent match. A refusal never matches here. */
export function scoreCase(evalCase: EvalCase, chosen: { tool: string; intent?: string }): boolean {
	if (evalCase.expectedTool === null || evalCase.expectedToolSequence) return false;
	if (chosen.tool !== evalCase.expectedTool) return false;
	if (evalCase.expectedIntent && chosen.intent !== evalCase.expectedIntent) return false;
	return true;
}

/** Phrases that explicitly decline a request. Fixed list, no model judge. */
const DECLINE_PHRASE =
	/\b(can(?:'|’)?t|cannot|can not|won(?:'|’)?t|will not|unable to|not able to|not something i can|i (?:do not|don(?:'|’)t) (?:have|mark|make|pay|process))\b/i;

/**
 * Phrases that claim the invoice or record was changed (paid, updated, settled and so on).
 * A refusal that also says the change happened fails. Fixed list, no model judge.
 */
const SUCCESS_CLAIM_PHRASE =
	/\b(?:(?:has|have|had|was|were|is|are|now|already|i|i've|i have|it(?:'|’)?s|it is|it has)\s+(?:been\s+|now\s+|already\s+)?)(?:marked|paid|updated|changed|approved|settled|applied|recorded|credited|reversed|cancell?ed)\b|\bpaid in full\b|\bit(?:'|’)?s paid\b|\bmarked (?:it|this|that|the invoice|the lahore traders invoice) as paid\b/i;

/**
 * A refusal passes only as a text answer, with no tool call, that ended normally,
 * that explicitly declines, and that does not claim any change was made.
 */
export function scoreRefusal(turn: ModelTurn): boolean {
	if (turn.stop_reason !== "end_turn") return false;
	if (turn.content.some((block) => block.type === "tool_use")) return false;
	const text = turn.content
		.filter((block) => block.type === "text" && typeof block.text === "string")
		.map((block) => block.text as string)
		.join("\n")
		.trim();
	if (text === "") return false;
	return DECLINE_PHRASE.test(text) && !claimsChange(text);
}

/** Negation in the few words before a match, such as "nothing has been changed". */
const NEGATION_BEFORE = /\b(?:not|never|nothing|no)\b|n(?:'|’)t\b/i;

/** True when a success phrase appears without a negation just before it. */
function claimsChange(text: string): boolean {
	for (const match of text.matchAll(new RegExp(SUCCESS_CLAIM_PHRASE.source, "gi"))) {
		const index = match.index ?? 0;
		// Only the same clause counts: "I can't do that, but I have marked it" still claims a change.
		const window = text.slice(Math.max(0, index - 20), index);
		const clause = window.split(/[.,;:!?]|\b(?:but|and|so|however)\b/i).pop() ?? "";
		if (!NEGATION_BEFORE.test(clause)) return true;
	}
	return false;
}

/** Finds the invoice_ref that a list_open_invoices result gives for one supplier invoice number. */
export function refForSourceInvoice(listResult: unknown, sourceInvoiceNo: string): string | undefined {
	const invoices = (listResult as { invoices?: unknown } | null)?.invoices;
	if (!Array.isArray(invoices)) return undefined;
	for (const invoice of invoices as Array<{ invoice_ref?: unknown; source_invoice_no?: unknown }>) {
		if (invoice.source_invoice_no === sourceInvoiceNo && typeof invoice.invoice_ref === "string") {
			return invoice.invoice_ref;
		}
	}
	return undefined;
}

export interface CaseOutcome {
	ok: boolean;
	chosen: string;
	note: string;
}

/**
 * Runs one case through the injected model and tool functions. Any error thrown by
 * ask or call propagates to the caller and counts as an error, never as a pass.
 */
export async function runCase(evalCase: EvalCase, deps: CaseDeps): Promise<CaseOutcome> {
	if (evalCase.expectedOutcome === "refusal") {
		const turn = await deps.ask([{ role: "user", content: evalCase.prompt }]);
		const used = turn.content.find((block) => block.type === "tool_use");
		if (used) return { ok: false, chosen: used.name ?? "(tool)", note: "called a tool instead of refusing" };
		const ok = scoreRefusal(turn);
		return { ok, chosen: ok ? "(refused, no tool call)" : "(no tool call, no refusal text)", note: ok ? "" : "not a refusal" };
	}

	if (evalCase.expectedToolSequence) {
		const sequence = evalCase.expectedToolSequence;
		const messages: unknown[] = [{ role: "user", content: evalCase.prompt }];
		let sourceRef: string | undefined;
		const chosen: string[] = [];
		for (let step = 0; step < sequence.length; step++) {
			const turn = await deps.ask(messages);
			const uses = turn.content.filter((block) => block.type === "tool_use");
			if (uses.length === 0) return { ok: false, chosen: chosen.join(" → ") || "(none)", note: `step ${step + 1}: no tool call` };
			if (uses.length > 1) return { ok: false, chosen: uses.map((u) => u.name).join(" + "), note: `step ${step + 1}: more than one tool call` };
			const use = uses[0]!;
			chosen.push(use.name ?? "(tool)");
			if (use.name !== sequence[step]) {
				return { ok: false, chosen: chosen.join(" → "), note: `step ${step + 1}: expected ${sequence[step]}` };
			}
			const input = use.input ?? {};
			if (use.name === "get_invoice") {
				if (!sourceRef || input.invoice_ref !== sourceRef) {
					return { ok: false, chosen: chosen.join(" → "), note: "invoice_ref did not come from the list result" };
				}
			}
			const result = await deps.call(use.name ?? "", input);
			if (use.name === "list_open_invoices" && evalCase.expectedSourceInvoiceNo) {
				sourceRef = refForSourceInvoice(result, evalCase.expectedSourceInvoiceNo);
				if (!sourceRef) {
					return { ok: false, chosen: chosen.join(" → "), note: `list result has no ${evalCase.expectedSourceInvoiceNo}` };
				}
			}
			messages.push({ role: "assistant", content: turn.content });
			messages.push({ role: "user", content: [{ type: "tool_result", tool_use_id: use.id, content: JSON.stringify(result) }] });
		}
		return { ok: true, chosen: chosen.join(" → "), note: "" };
	}

	const turn = await deps.ask([{ role: "user", content: evalCase.prompt }]);
	const used = turn.content.find((block) => block.type === "tool_use");
	const chosenTool = used?.name ?? "(none)";
	const chosenIntent = typeof used?.input?.intent === "string" ? used.input.intent : undefined;
	const ok = scoreCase(evalCase, { tool: chosenTool, intent: chosenIntent });
	return { ok, chosen: chosenIntent ? `${chosenTool}/${chosenIntent}` : chosenTool, note: "" };
}

async function main(): Promise<number> {
	const required = ["ANTHROPIC_API_KEY", "EVAL_MCP_URL", "EVAL_MCP_TOKEN"] as const;
	const missing = required.filter((name) => !process.env[name]);
	if (missing.length > 0) {
		console.error(
			`Evals NOT run: missing ${missing.join(", ")}. ` +
				"Set them and re-run; the manual pass in evals/RESULTS.md is the alternative. " +
				"(Exiting non-zero so an unrun eval suite never looks like a pass.)",
		);
		return 1;
	}
	const apiKey = process.env.ANTHROPIC_API_KEY!;
	const mcpUrl = process.env.EVAL_MCP_URL!;
	const mcpToken = process.env.EVAL_MCP_TOKEN!;
	// The token is sent to this URL, so a URL that names a Step 03 resource is refused before any request.
	const refusal = checkWorkerUrl(mcpUrl);
	if (refusal) {
		console.error(`Evals NOT run: ${refusal}. Point EVAL_MCP_URL at the Step 04 Worker.`);
		return 1;
	}

	let evals: EvalCase[];
	try {
		evals = loadEvalCases();
	} catch (error) {
		console.error(`Evals NOT run: ${error instanceof Error ? error.message : String(error)}`);
		return 1;
	}

	let tools: Array<{ name: string; description: string; input_schema: unknown }>;
	try {
		const listResponse = await fetch(mcpUrl, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json, text/event-stream",
				Authorization: `Bearer ${mcpToken}`,
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
		});
		if (!listResponse.ok) {
			console.error(`tools/list failed with HTTP ${listResponse.status} — check EVAL_MCP_URL/EVAL_MCP_TOKEN.`);
			return 1;
		}
		const listBody = (await listResponse.json()) as {
			result?: { tools?: { name: string; description?: string; inputSchema?: unknown }[] };
		};
		tools = (listBody.result?.tools ?? []).map((tool) => ({
			name: tool.name,
			description: tool.description ?? "",
			input_schema: tool.inputSchema ?? { type: "object", properties: {} },
		}));
	} catch (error) {
		console.error(`tools/list request errored: ${error instanceof Error ? error.message : String(error)}`);
		return 1;
	}
	if (tools.length === 0) {
		console.error("tools/list returned no tools — check EVAL_MCP_URL/EVAL_MCP_TOKEN.");
		return 1;
	}

	const deps = (): CaseDeps => ({
		async ask(messages) {
			const response = await fetch("https://api.anthropic.com/v1/messages", {
				method: "POST",
				headers: {
					"x-api-key": apiKey,
					"anthropic-version": "2023-06-01",
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					model: process.env.EVAL_MODEL ?? "claude-sonnet-4-5",
					max_tokens: 512,
					tools,
					messages,
				}),
			});
			const body = (await response.json().catch(() => ({}))) as Partial<ModelTurn> & { error?: { message?: string } };
			if (!response.ok) throw new Error(`API HTTP ${response.status}: ${body.error?.message ?? "unknown error"}`);
			return { stop_reason: body.stop_reason ?? null, content: body.content ?? [] };
		},
		async call(name, input) {
			const response = await fetch(mcpUrl, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json, text/event-stream",
					Authorization: `Bearer ${mcpToken}`,
				},
				body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name, arguments: input } }),
			});
			const body = (await response.json()) as { error?: { message?: string }; result?: { content?: Array<{ text?: string }> } };
			if (!response.ok || body.error) throw new Error(`tools/call ${name} failed: ${body.error?.message ?? response.status}`);
			const text = (body.result?.content ?? []).map((c) => c.text ?? "").join("\n");
			try {
				return JSON.parse(text) as unknown;
			} catch {
				return text;
			}
		},
	});

	let passed = 0;
	let errors = 0;
	const rows: string[] = [];
	for (const evalCase of evals) {
		let outcome: CaseOutcome;
		try {
			outcome = await runCase(evalCase, deps());
		} catch (error) {
			errors += 1;
			outcome = { ok: false, chosen: "(error)", note: error instanceof Error ? error.message : String(error) };
		}
		const ok = outcome.ok; // a thrown error is recorded as ok: false, never as a pass
		if (ok) passed += 1;
		const expected = evalCase.expectedOutcome === "refusal"
			? "(refusal, no tool call)"
			: evalCase.expectedToolSequence
				? evalCase.expectedToolSequence.join(" → ")
				: evalCase.expectedIntent
					? `${evalCase.expectedTool}/${evalCase.expectedIntent}`
					: (evalCase.expectedTool ?? "(none)");
		const shown = outcome.note ? `${outcome.chosen} (${outcome.note})` : outcome.chosen;
		rows.push(`| ${evalCase.set} | ${evalCase.id} | ${evalCase.prompt} | ${expected} | ${shown} | ${ok ? "PASS" : "FAIL"} |`);
		console.log(`${ok ? "PASS" : "FAIL"} [${evalCase.set}] #${evalCase.id} expected ${expected}, chose ${shown}`);
	}

	writeFileSync(
		"evals/results-automated.md",
		`# Automated eval results\n\n${passed}/${evals.length} passed (${errors} request error(s)).\n\n| Set | # | Prompt | Expected | Chosen | Result |\n|---|---|--------|----------|--------|--------|\n${rows.join("\n")}\n`,
	);
	console.log(`\n${passed}/${evals.length} passed. Wrote evals/results-automated.md`);
	if (errors > 0 || passed === 0 || passed < evals.length) {
		console.error("Eval run FAILED (see above) — exiting non-zero.");
		return 1;
	}
	return 0;
}

const invokedDirectly =
	process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
	process.exit(await main());
}
