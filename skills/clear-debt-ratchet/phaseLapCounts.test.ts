/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// Each phase has its own limit of 10 laps.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtPhase } from "./debtPhases.ts";
import { LapActionName, selectLapAction } from "./lapAction.ts";
import { computeNextLapState } from "./lapNextState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

test("test_ten_laps_of_the_tests_phase_do_not_stop_the_names_phase", () => {
    const state = buildLapState({ lapCount: 10, phaseLapCounts: { [DebtPhase.TestForm]: 10 } });
    const choice = selectLapAction(buildLapFacts({ hasRenames: true }), state);
    assert.equal(choice.action, LapActionName.Rename);
});

test("test_lap_11_of_one_phase_stops_and_names_the_phase", () => {
    const state = buildLapState({ phaseLapCounts: { [DebtPhase.Names]: 10 } });
    const choice = selectLapAction(buildLapFacts({ hasRenames: true }), state);
    assert.equal(choice.action, LapActionName.Limit);
    assert.ok(choice.reason.includes(DebtPhase.Names), choice.reason);
});

test("test_a_return_to_a_phase_goes_on_from_its_count", () => {
    const state = buildLapState({ lapCount: 5, phaseLapCounts: { [DebtPhase.TestForm]: 3, [DebtPhase.Rest]: 2 } });
    const choice = { action: LapActionName.Fix, reason: "", isLapStart: true, phase: DebtPhase.TestForm };
    const nextState = computeNextLapState(state, choice, buildLapFacts({}));
    assert.deepEqual(nextState.phaseLapCounts, { [DebtPhase.TestForm]: 4, [DebtPhase.Rest]: 2 });
    assert.equal(nextState.lapCount, 6);
});
*/
