// test-helpers
/* Out of use: S_TURN_OFF_OLD.
import { strict as assert } from "node:assert";
import type { DebtPhase } from "./debtPhases.ts";
import { type LapActionName, selectLapAction, type LapFacts } from "./lapAction.ts";
import type { LapState } from "./lapState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

export function assertChoice(facts: Partial<LapFacts>, state: Partial<LapState>, action: LapActionName, phase: DebtPhase | undefined): void {
    const choice = selectLapAction(buildLapFacts(facts), buildLapState(state));
    assert.deepEqual([choice.action, choice.phase], [action, phase]);
}

export function assertPhaseCommand(facts: Partial<LapFacts>, onlyPhase: DebtPhase, action: LapActionName, reason: string): void {
    const choice = selectLapAction(buildLapFacts(facts), buildLapState({}), onlyPhase);
    assert.deepEqual([choice.action, choice.reason], [action, reason]);
}
*/
