import { closeSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeSync } from "node:fs";

// The run's state, kept in a file so that a paused run can be resumed by a new process.
// "running" means a run started and did not finish. A crash leaves the state as "running",
// and nothing resumes or starts from it until a person looks and recovers it (recovery.ts). A recovered
// run is "abandoned": it is never resumed, and a person starts a new run on purpose.

export type RunStatus = "running" | "paused" | "finished" | "abandoned";

export interface RunState {
  runId: string;
  status: RunStatus;
  // The SDK session to continue. Null when no session id was seen, which means no resume is possible.
  sessionId: string | null;
  updated_at: string;
}

// Writes the state through a temporary file: the data is flushed to disk before the rename, so a
// crash leaves either the old state or the new one, never half of one. Directory flushes are not
// portable (Windows), so the rename itself is the last step; see NOTES.md for the limit.
export function writeRunState(path: string, state: RunState): void {
  const tmp = `${path}.tmp`;
  const fd = openSync(tmp, "w");
  try {
    writeSync(fd, JSON.stringify(state, null, 2) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, path);
}

// Returns undefined when no run has been recorded. A damaged file is refused, not guessed at.
export function readRunState(path: string): RunState | undefined {
  if (!existsSync(path)) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error("run state file is not valid JSON; refusing to read it");
  }
  const s = parsed as Partial<RunState>;
  const statuses: RunStatus[] = ["running", "paused", "finished", "abandoned"];
  if (
    typeof s.runId !== "string" ||
    typeof s.status !== "string" ||
    !statuses.includes(s.status as RunStatus) ||
    !(typeof s.sessionId === "string" || s.sessionId === null) ||
    typeof s.updated_at !== "string"
  ) {
    throw new Error("run state file has an unexpected shape; refusing to read it");
  }
  return s as RunState;
}
