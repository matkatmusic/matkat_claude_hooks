// The lap state after each action.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { LapActionName, LapPhase, selectLapAction } from "./lapAction.ts";
import { LapActionName, LapPhase } from "./lapAction.ts";
import { computeNextLapState } from "./lapNextState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

function assertLapStartCountsTheLapAndStoresItsDebtLines(): void {
    // The second lap starts.
    const choice = { action: LapActionName.Fix, reason: "", isLapStart: true };
    const nextState = computeNextLapState(buildLapState({ lapCount: 1 }), choice, buildLapFacts({ debtLines: ["a"] }));
    // The count goes up and the debt lines of this lap are stored.
    assert.equal(nextState.lapCount, 2);
    assert.deepEqual(nextState.lastLapDebtLines, ["a"]);
}

function assertActionSetsThePhase(action: LapActionName, nextPhase: LapPhase): void {
    // An action in the middle of a lap.
    const state = buildLapState({ lapCount: 1, nextPhase: LapPhase.Values, lastLapDebtLines: ["old"], triedSplitFiles: ["a.ts"] });
    const nextState = computeNextLapState(state, { action, reason: "", isLapStart: false }, buildLapFacts({}));
    // The phase moves on, the tried split files stay, and the lap data stays.
    assert.equal(nextState.nextPhase, nextPhase);
    assert.deepEqual(nextState.triedSplitFiles, ["a.ts"]);
    assert.equal(nextState.lapCount, 1);
    assert.deepEqual(nextState.lastLapDebtLines, ["old"]);
}

function assertSplitActionKeepsThePhaseAndAddsTheSplitFiles(): void {
    // A split in the middle of a lap, after a split lap of a.ts.
    const choice = { action: LapActionName.Split, reason: "", isLapStart: false };
    const state = buildLapState({ nextPhase: LapPhase.Fix, triedSplitFiles: ["a.ts"] });
    const nextState = computeNextLapState(state, choice, buildLapFacts({ splitFiles: ["a.ts", "b.ts"] }));
    assert.equal(nextState.nextPhase, LapPhase.Fix);
    // each file is stored one time
    assert.deepEqual(nextState.triedSplitFiles, ["a.ts", "b.ts"]);
}

/* Out of use, user decision: a long file gets one split lap, then it is skipped. The loop does not stop for it.
function assertSplitThatChangedNothingStopsOnEveryLaterCall(): void {
    // Setup: the same long file at each of three calls.
    const facts = buildLapFacts({ splitFiles: ["a.ts"] });
    let state = buildLapState({});
    const actions: LapActionName[] = [];
    for (let call = 0; call < 3; call++) {
        const choice = selectLapAction(facts, state);
        actions.push(choice.action);
        state = computeNextLapState(state, choice, facts);
    }
    // Verification: one split, then stop two times in a row.
    assert.deepEqual(actions, [LapActionName.Split, LapActionName.Stop, LapActionName.Stop]);
}
*/

function main(): void {
    // test("test_split_that_changed_nothing_stops_on_every_later_call", assertSplitThatChangedNothingStopsOnEveryLaterCall);
    test("test_lap_start_counts_the_lap_and_stores_its_debt_lines", assertLapStartCountsTheLapAndStoresItsDebtLines);
    // test("test_rename_action_sets_the_values_phase", assertActionSetsThePhase.bind(null, LapActionName.Rename, LapPhase.Values));
    test("test_rename_action_sets_the_rename_phase", assertActionSetsThePhase.bind(null, LapActionName.Rename, LapPhase.Rename));
    test("test_values_action_sets_the_fix_phase", assertActionSetsThePhase.bind(null, LapActionName.Values, LapPhase.Fix));
    test("test_fix_action_sets_the_rename_phase", assertActionSetsThePhase.bind(null, LapActionName.Fix, LapPhase.Rename));
    test("test_done_action_sets_the_rename_phase", assertActionSetsThePhase.bind(null, LapActionName.Done, LapPhase.Rename));
    test("test_stop_action_sets_the_rename_phase", assertActionSetsThePhase.bind(null, LapActionName.Stop, LapPhase.Rename));
    test("test_limit_action_sets_the_rename_phase", assertActionSetsThePhase.bind(null, LapActionName.Limit, LapPhase.Rename));
    test("test_split_action_keeps_the_phase_and_adds_the_split_files", assertSplitActionKeepsThePhaseAndAddsTheSplitFiles);
}

if (import.meta.main) {
    main();
}
