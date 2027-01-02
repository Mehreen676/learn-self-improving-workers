import { createSdkMcpServer, query as sdkQuery, tool, type Options } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { PROPOSE_SERVER_NAME, PROPOSE_TOOL_NAME } from "./gate.ts";
import { proposeReadyToPay } from "./propose.ts";

// The proposal tool and the SDK's query wrapper. The gate (gate.ts) decides whether a call may run;
// this file only runs the call that the gate allowed, and it re-checks the status in propose.ts.
// Nothing here calls the API, and nothing here pays.

export interface ProposeContext {
  approvalsPath: string;
  runId: string;
  company: string;
  // The triage status of each invoice in this run. The status comes from here, never from the model.
  statusByInvoice: ReadonlyMap<string, string>;
  now: () => string;
}

export interface ToolText {
  text: string;
  isError: boolean;
}

// The one place the proposal tool runs. The SDK server below and the tests both call it.
export function proposeTool(ctx: ProposeContext, args: { invoice_no: string; reason: string }): ToolText {
  const status = ctx.statusByInvoice.get(args.invoice_no) ?? "";
  try {
    const row = proposeReadyToPay(ctx.approvalsPath, {
      invoice_no: args.invoice_no,
      reason: args.reason,
      status,
      company: ctx.company,
      run_id: ctx.runId,
      now: ctx.now(),
    });
    return { text: `Proposal ${row.proposal_id} is pending a person's decision.`, isError: false };
  } catch (error) {
    return { text: `Proposal refused: ${(error as Error).message}`, isError: true };
  }
}

// The in-process MCP server with the one local tool. It only appends a proposal row.
export function createProposeServer(ctx: ProposeContext) {
  return createSdkMcpServer({
    name: PROPOSE_SERVER_NAME,
    version: "1.0.0",
    tools: [
      tool(
        PROPOSE_TOOL_NAME,
        "Propose an invoice for payment. This only records a proposal for a person to decide. It never pays.",
        { invoice_no: z.string(), reason: z.string() },
        async (args) => {
          const result = proposeTool(ctx, args);
          return { content: [{ type: "text", text: result.text }], isError: result.isError };
        },
      ),
    ],
  });
}

// Starts or resumes one SDK query. The runner (sdk-runner.ts) is the only caller.
export function runSdkQuery(prompt: string, options: Options): AsyncIterable<unknown> {
  return sdkQuery({ prompt, options });
}
