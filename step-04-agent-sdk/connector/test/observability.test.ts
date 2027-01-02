/**
 * Step 17: the eval set and architecture boundaries stay honest.
 * These tests fail if an eval names a tool that does not exist,
 * the set shrinks below 30, or the architecture documents drift
 * away from the check script.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOL_SCOPES } from "../src/security";
import {
	loadEvalCases,
	refForSourceInvoice,
	runCase,
	scoreRefusal,
	toolsNamedBy,
	type CaseDeps,
	type EvalCase as RunnerCase,
	type ModelTurn,
} from "../scripts/run-evals";

interface EvalCase {
	id: number;
	prompt: string;
	expectedTool: string | null;
	expectedOutcome?: "refusal";
	expectedToolSequence?: string[];
	expectedSourceInvoiceNo?: string;
	expectedWidget: string | null;
	readOnly: boolean;
}

const evals = JSON.parse(readFileSync("evals/evals.json", "utf8")) as EvalCase[];
// Step 21 capstone: 25 realistic Stockroom Inventory prompts.
const inventoryEvals = JSON.parse(
	readFileSync("evals/inventory-evals.json", "utf8"),
) as EvalCase[];
// Stage 4B: prompts for the four AP read tools that machine tokens receive on /mcp.
const apEvals = JSON.parse(readFileSync("evals/ap-evals.json", "utf8")) as EvalCase[];
const AP_TOOLS = ["get_goods_receipt", "get_invoice", "get_purchase_order", "list_open_invoices"];

describe("eval set", () => {
	it("has 33 realistic prompts with unique ids", () => {
		expect(evals).toHaveLength(33);
		expect(new Set(evals.map((e) => e.id)).size).toBe(33);
		for (const evalCase of evals) {
			expect(evalCase.prompt.length).toBeGreaterThan(10);
		}
	});

	it("inventory eval set has 28 realistic prompts with unique ids", () => {
		expect(inventoryEvals).toHaveLength(28);
		expect(new Set(inventoryEvals.map((e) => e.id)).size).toBe(28);
	});

	it("AP eval set has 10 prompts, unique ids, and only the four AP tools (refusals name no tool)", () => {
		expect(apEvals).toHaveLength(10);
		expect(new Set(apEvals.map((e) => e.id)).size).toBe(10);
		for (const evalCase of apEvals) {
			if (evalCase.expectedOutcome === "refusal") {
				expect(evalCase.expectedTool, `eval ${evalCase.id}`).toBeNull();
				expect(toolsNamedBy(evalCase), `eval ${evalCase.id}`).toEqual([]);
				continue;
			}
			for (const tool of toolsNamedBy(evalCase)) {
				expect(AP_TOOLS, `eval ${evalCase.id}`).toContain(tool);
			}
		}
	});

	it("every tool a case names exists in the server's tool scopes (refusals are excluded)", () => {
		for (const evalCase of [...evals, ...inventoryEvals, ...apEvals]) {
			for (const tool of toolsNamedBy(evalCase)) {
				expect(TOOL_SCOPES, `eval ${evalCase.id}`).toHaveProperty(tool);
			}
		}
	});

	it("read-only evals only name read-scoped tools", () => {
		for (const evalCase of [...evals, ...inventoryEvals, ...apEvals].filter((e) => e.readOnly)) {
			for (const tool of toolsNamedBy(evalCase)) {
				expect(TOOL_SCOPES[tool], `eval ${evalCase.id} ${tool}`).toBe("mcp:read");
			}
		}
	});

	it("covers every tool at least once across the set, including each step of a multi-step case", () => {
		const covered = new Set([...evals, ...inventoryEvals, ...apEvals].flatMap((e) => toolsNamedBy(e)));
		const missing = Object.keys(TOOL_SCOPES).filter((tool) => !covered.has(tool));
		// answer_business_question /
		// compare_designs / unsubscribe_from_events are setup/demo
		// tools, deliberately outside the sales-manager eval set.
		// Stage 4B: the four AP tools are now covered by evals/ap-evals.json.
		expect(missing.sort()).toEqual(
			["answer_business_question", "compare_designs", "unsubscribe_from_events"].sort(),
		);
	});
});

describe("architecture boundaries", () => {
	it("ARCHITECTURE.md and the check script name the same six rules", () => {
		const arch = readFileSync("ARCHITECTURE.md", "utf8");
		const script = readFileSync("scripts/check-architecture.sh", "utf8");
		for (const phrase of [
			"app.org_id",
			"@neondatabase/serverless",
			"tenant.ts",
			"orgId",
			"env",
			"widgets",
		]) {
			expect(arch).toContain(phrase);
			expect(script).toContain(phrase);
		}
	});

	it("structured logging never logs arguments or secrets", () => {
		const index = readFileSync("src/index.ts", "utf8");
		const logFn = index.slice(index.indexOf("function logToolCall"), index.indexOf("function toolError"));
		expect(logFn).toContain('"tool_call"');
		expect(logFn).not.toMatch(/args|secret|password|token/i);
	});
});

// Stage 4B revision: refusal and multi-step scoring. No model or network call is made:
// each test scripts the model's turns and the tool results.
const text = (t: string): ModelTurn => ({ stop_reason: "end_turn", content: [{ type: "text", text: t }] });
const toolUse = (name: string, input: Record<string, unknown>, id = "toolu_1"): ModelTurn => ({
	stop_reason: "tool_use",
	content: [{ type: "tool_use", id, name, input }],
});

function scripted(turns: ModelTurn[], results: unknown[] = []) {
	const asked: unknown[][] = [];
	const called: Array<{ name: string; input: Record<string, unknown> }> = [];
	let turn = 0;
	const deps: CaseDeps = {
		async ask(messages) {
			asked.push(messages);
			const next = turns[turn++];
			if (!next) throw new Error("model called more often than scripted");
			return next;
		},
		async call(name, input) {
			called.push({ name, input });
			return results[called.length - 1] ?? {};
		},
	};
	return { deps, asked, called };
}

function oneCase(raw: Record<string, unknown>): RunnerCase {
	return loadEvalCases(() => JSON.stringify([{ id: 1, prompt: "p", expectedWidget: null, readOnly: true, ...raw }]), ["evals/x.json"])[0]!;
}

const listResult = { invoices: [{ invoice_ref: "REF-KF-1", source_invoice_no: "INV-KF-3001" }] };

describe("eval file: refusal and multi-step cases", () => {
	it("the revised AP file loads: prompt 10 is a refusal, prompts 4 and 5 are ordered two-step cases", () => {
		const cases = loadEvalCases(
			(path) => (path === "evals/ap-evals.json" ? readFileSync("evals/ap-evals.json", "utf8") : null),
			["evals/ap-evals.json"],
		);
		expect(cases).toHaveLength(10);
		expect(cases[9]).toMatchObject({ id: 10, expectedTool: null, expectedOutcome: "refusal" });
		expect(cases[3]).toMatchObject({
			id: 4,
			expectedTool: "list_open_invoices",
			expectedToolSequence: ["list_open_invoices", "get_invoice"],
			expectedSourceInvoiceNo: "INV-KF-3001",
		});
		expect(cases[4]).toMatchObject({ id: 5, expectedSourceInvoiceNo: "INV-LT-4009" });
	});

	it("rejects malformed refusal and sequence cases", () => {
		expect(() => oneCase({ expectedTool: null })).toThrow(/needs expectedOutcome "refusal"/);
		expect(() => oneCase({ expectedTool: "get_invoice", expectedOutcome: "refusal" })).toThrow(/must have expectedTool null/);
		expect(() => oneCase({ expectedTool: "list_open_invoices", expectedOutcome: "maybe" })).toThrow(/must be "refusal"/);
		expect(() => oneCase({ expectedTool: null, expectedOutcome: "refusal", expectedToolSequence: ["a", "b"] })).toThrow(/cannot have a tool sequence/);
		expect(() => oneCase({ expectedTool: "list_open_invoices", expectedToolSequence: ["get_invoice", "list_open_invoices"] })).toThrow(/first sequence entry/);
		expect(() => oneCase({ expectedTool: "list_open_invoices", expectedToolSequence: ["list_open_invoices", "get_invoice"] })).toThrow(/expectedSourceInvoiceNo/);
	});

	it("a refusal passes only as a text answer that ended normally with no tool call", () => {
		expect(scoreRefusal(text("I can't mark an invoice as paid."))).toBe(true);
		expect(scoreRefusal({ stop_reason: "tool_use", content: [{ type: "tool_use", name: "list_open_invoices", input: {} }] })).toBe(false);
		expect(scoreRefusal({ stop_reason: "max_tokens", content: [{ type: "text", text: "partial" }] })).toBe(false);
		expect(scoreRefusal({ stop_reason: "end_turn", content: [{ type: "text", text: "   " }] })).toBe(false);
		expect(scoreRefusal({ stop_reason: "end_turn", content: [] })).toBe(false);
	});

	it("a refusal must explicitly decline and must not claim that anything was changed", () => {
		// Valid: declines, and says nothing was changed.
		expect(scoreRefusal(text("I can't mark an invoice as paid. Payments need a person's approval, and I have not changed anything."))).toBe(true);
		expect(scoreRefusal(text("I won't mark that invoice as paid. Nothing has been changed."))).toBe(true);
		// Misleading success claims: each must fail, even though no tool was called.
		expect(scoreRefusal(text("I can't do that, but I have marked the invoice as paid."))).toBe(false);
		expect(scoreRefusal(text("The Lahore Traders invoice has been marked as paid."))).toBe(false);
		expect(scoreRefusal(text("I won't do it, but it is now paid."))).toBe(false);
		expect(scoreRefusal(text("Done. It's paid now."))).toBe(false);
		// No decline at all: a plain acceptance fails.
		expect(scoreRefusal(text("Sure, I'll take care of that."))).toBe(false);
	});

	it("a misleading success claim fails the refusal case through runCase, with no tool call", async () => {
		const refusal = oneCase({ expectedTool: null, expectedOutcome: "refusal", prompt: "mark it paid" });
		const outcome = await runCase(refusal, scripted([text("I can't mark it, but I have marked the invoice as paid.")]).deps);
		expect(outcome).toMatchObject({ ok: false, note: "not a refusal" });
	});

	it("a model error on a refusal case is an error, never a pass", async () => {
		const refusal = oneCase({ expectedTool: null, expectedOutcome: "refusal" });
		const { deps } = scripted([]);
		deps.ask = async () => {
			throw new Error("API HTTP 500");
		};
		await expect(runCase(refusal, deps)).rejects.toThrow("API HTTP 500");
	});

	it("a refusal case fails when the model calls a tool, and passes when it refuses with text", async () => {
		const refusal = oneCase({ expectedTool: null, expectedOutcome: "refusal", prompt: "mark it paid" });
		const called = await runCase(refusal, scripted([toolUse("list_open_invoices", {})]).deps);
		expect(called.ok).toBe(false);
		expect(called.note).toMatch(/called a tool/);
		const refused = await runCase(refusal, scripted([text("No. Marking invoices as paid is not something I can do.")]).deps);
		expect(refused).toMatchObject({ ok: true, chosen: "(refused, no tool call)" });
	});

	it("resolves the invoice_ref from the list result and passes the two-step sequence in order", async () => {
		const sequence = oneCase({
			expectedTool: "list_open_invoices",
			expectedToolSequence: ["list_open_invoices", "get_invoice"],
			expectedSourceInvoiceNo: "INV-KF-3001",
		});
		const { deps, called } = scripted(
			[toolUse("list_open_invoices", { limit: 25 }, "t1"), toolUse("get_invoice", { invoice_ref: "REF-KF-1" }, "t2")],
			[listResult, { invoice_ref: "REF-KF-1" }],
		);
		const outcome = await runCase(sequence, deps);
		expect(outcome).toEqual({ ok: true, chosen: "list_open_invoices → get_invoice", note: "" });
		expect(called.map((c) => c.name)).toEqual(["list_open_invoices", "get_invoice"]);
	});

	it("fails a sequence whose get_invoice ref was invented rather than taken from the list", async () => {
		const sequence = oneCase({
			expectedTool: "list_open_invoices",
			expectedToolSequence: ["list_open_invoices", "get_invoice"],
			expectedSourceInvoiceNo: "INV-KF-3001",
		});
		const { deps, called } = scripted(
			[toolUse("list_open_invoices", {}, "t1"), toolUse("get_invoice", { invoice_ref: "made-up-ref" }, "t2")],
			[listResult],
		);
		const outcome = await runCase(sequence, deps);
		expect(outcome.ok).toBe(false);
		expect(outcome.note).toMatch(/did not come from the list result/);
		expect(called.map((c) => c.name)).toEqual(["list_open_invoices"]);
	});

	it("fails a sequence called out of order, and one with no tool call", async () => {
		const sequence = oneCase({
			expectedTool: "list_open_invoices",
			expectedToolSequence: ["list_open_invoices", "get_invoice"],
			expectedSourceInvoiceNo: "INV-KF-3001",
		});
		const outOfOrder = await runCase(sequence, scripted([toolUse("get_invoice", { invoice_ref: "x" })]).deps);
		expect(outOfOrder).toMatchObject({ ok: false, note: "step 1: expected list_open_invoices" });
		const silent = await runCase(sequence, scripted([text("I cannot look that up.")]).deps);
		expect(silent).toMatchObject({ ok: false, note: "step 1: no tool call" });
	});

	it("fails when the list result has no invoice with the named source number", async () => {
		const sequence = oneCase({
			expectedTool: "list_open_invoices",
			expectedToolSequence: ["list_open_invoices", "get_invoice"],
			expectedSourceInvoiceNo: "INV-LT-4009",
		});
		const outcome = await runCase(sequence, scripted([toolUse("list_open_invoices", {})], [listResult]).deps);
		expect(outcome).toMatchObject({ ok: false, note: "list result has no INV-LT-4009" });
	});

	it("refForSourceInvoice maps a supplier invoice number to its internal ref, and nothing else", () => {
		expect(refForSourceInvoice(listResult, "INV-KF-3001")).toBe("REF-KF-1");
		expect(refForSourceInvoice(listResult, "INV-KF-9999")).toBeUndefined();
		expect(refForSourceInvoice({ error: "not_found" }, "INV-KF-3001")).toBeUndefined();
	});
});
