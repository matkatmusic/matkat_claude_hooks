// test-helpers
/* Out of use: S_TURN_OFF_OLD.
import { strict as assert } from "node:assert";
import { LapActionName, LapPhase } from "./lapAction.ts";
import { computeNextLapState } from "./lapNextState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

export function assertActionSetsThePhase(action: LapActionName, nextPhase: LapPhase): void {
    // An action in the middle of a lap.
    const state = buildLapState({ lapCount: 1, nextPhase: LapPhase.Values, lastLapDebtLines: ["old"], triedSplitFiles: ["a.ts"] });
    const nextState = computeNextLapState(state, { action, reason: "", isLapStart: false }, buildLapFacts({}));
    // The phase moves on, the tried split files stay, and the lap data stays.
    assert.equal(nextState.nextPhase, nextPhase);
    assert.deepEqual(nextState.triedSplitFiles, ["a.ts"]);
    assert.equal(nextState.lapCount, 1);
    assert.deepEqual(nextState.lastLapDebtLines, ["old"]);
}
*/
