import { createSdkMcpServer, query, tool, type Options } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { PROPOSE_SERVER_NAME, PROPOSE_TOOL_NAME } from "./gate.ts";
import { proposeReadyToPay } from "./propose.ts";

// The adapter to the Agent SDK. It is type-checked against the pinned SDK but is not run in tests:
// a real run needs the Anthropic API key, which this step does not use yet.

export interface ProposeContext {
  approvalsPath: string;
  runId: string;
  company: string;
  // The triage status of each invoice in this run. The status comes from here, never from the model.
  statusByInvoice: ReadonlyMap<string, string>;
  now: () => string;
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
            return { content: [{ type: "text", text: `Proposal ${row.proposal_id} is pending a person's decision.` }] };
          } catch (error) {
            return { content: [{ type: "text", text: `Proposal refused: ${(error as Error).message}` }], isError: true };
          }
        },
      ),
    ],
  });
}

// Starts one SDK query. The caller reads the messages and stops when the workflow is paused.
export function runSdkQuery(prompt: string, options: Options): AsyncIterable<unknown> {
  return query({ prompt, options });
}
