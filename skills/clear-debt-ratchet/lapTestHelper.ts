// Shared by the test files of the lap rules.
import type { LapFacts } from "./lapAction.ts";
import { createEmptyLapState, type LapState } from "./lapState.ts";

export function buildLapFacts(changes: Partial<LapFacts>): LapFacts {
    return { total: 5, splitFiles: [], debtLines: ["a.ts:1: x"], hasRenames: false, hasValueJobs: false, ...changes };
}

export function buildLapState(changes: Partial<LapState>): LapState {
    return { ...createEmptyLapState(), ...changes };
}
