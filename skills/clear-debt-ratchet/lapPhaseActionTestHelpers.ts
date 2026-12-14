// test-helpers
/* Out of use: S_TURN_OFF_OLD.
import { strict as assert } from "node:assert";
import { LapActionName, selectLapAction, type LapFacts } from "./lapAction.ts";
import type { LapState } from "./lapState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

export function assertChoice(facts: Partial<LapFacts>, state: Partial<LapState>, action: LapActionName, isLapStart: boolean): void {
    // The rules give this action, and say whether a new lap starts.
    const choice = selectLapAction(buildLapFacts(facts), buildLapState(state));
    assert.equal(choice.action, action);
    assert.equal(choice.isLapStart, isLapStart);
}
*/
