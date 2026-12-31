// The stop reasons of a run. A run ends with exactly one of these.
export type StopReason = "finished" | "turn_limit" | "cost_cap" | "time_limit" | "model_declined" | "failed";

export interface BudgetLimits {
  maxTurns: number;
  costCapUsd: number;
  runTimeMs: number;
  requestDeadlineMs: number;
}

// A pre-call check returns the stop reason that applies, or null when the call may go ahead.
export interface PreCallCheck {
  stop: Exclude<StopReason, "finished" | "model_declined" | "failed"> | null;
  reason: string;
}

// Tracks turns, spend, reservations and time for one run. Every model call is
// checked here before it is made. Time comes from an injected clock.
//
// Cost accounting (Decision 26): before an attempt, its estimated cost is reserved
// against the cap. On success the reservation is settled with the actual cost.
// A failed attempt keeps its reservation: failed requests may still be billed, and
// no official evidence says otherwise.
export class RunBudget {
  private turnsUsed = 0;
  private spentUsd = 0;
  private nextReservationId = 1;
  private readonly reservations = new Map<number, number>();
  private readonly startMs: number;

  constructor(
    private readonly limits: BudgetLimits,
    private readonly clock: () => number = () => Date.now(),
  ) {
    this.startMs = clock();
  }

  get turns(): number {
    return this.turnsUsed;
  }

  // Actual cost of completed calls only.
  get spentUsdSoFar(): number {
    return this.spentUsd;
  }

  // Cost still held by reservations (failed attempts, and calls not yet settled).
  get reservedUsd(): number {
    let total = 0;
    for (const amount of this.reservations.values()) total += amount;
    return total;
  }

  remainingMs(): number {
    return this.limits.runTimeMs - (this.clock() - this.startMs);
  }

  // The per-request deadline is the smaller of the fixed deadline and the time left in the run (Decision 14).
  requestTimeoutMs(): number {
    return Math.max(0, Math.min(this.limits.requestDeadlineMs, this.remainingMs()));
  }

  // Checked before every model call and before every retry. Spend, reservations and
  // the estimate for the next call must together fit under the cap.
  preCall(estimatedNextCallUsd: number): PreCallCheck {
    if (this.turnsUsed >= this.limits.maxTurns) {
      return { stop: "turn_limit", reason: `turn limit of ${this.limits.maxTurns} reached` };
    }
    if (this.remainingMs() <= 0) {
      return { stop: "time_limit", reason: "run time limit reached" };
    }
    if (this.spentUsd + this.reservedUsd + estimatedNextCallUsd > this.limits.costCapUsd) {
      return { stop: "cost_cap", reason: "the estimated next call would exceed the remaining cost budget" };
    }
    return { stop: null, reason: "" };
  }

  // Holds an amount against the cap. Returns the id needed to settle it.
  reserve(amountUsd: number): number {
    const id = this.nextReservationId++;
    this.reservations.set(id, amountUsd);
    return id;
  }

  // Replaces a reservation with the actual cost of a successful call.
  settle(id: number, actualUsd: number): void {
    if (!this.reservations.delete(id)) throw new Error(`no reservation ${id} to settle`);
    this.spentUsd += actualUsd;
  }

  // Counts one completed model response as a turn.
  countTurn(): void {
    this.turnsUsed += 1;
  }
}
