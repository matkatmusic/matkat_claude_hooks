/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// The rules that do not depend on the lap phase: done and split.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { LapActionName, LapPhase, listUntriedSplitFiles, selectLapAction } from "./lapAction.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

test("test_total_zero_gives_done", () => {
    // No debt is left, so the loop is done.
    assert.equal(selectLapAction(buildLapFacts({ total: 0 }), buildLapState({})).action, LapActionName.Done);
});

test("test_total_zero_in_the_middle_of_a_lap_gives_done", () => {
    // The debt is gone after the rename phase.
    const state = buildLapState({ lapCount: 1, nextPhase: LapPhase.Values });
    assert.equal(selectLapAction(buildLapFacts({ total: 0 }), state).action, LapActionName.Done);
});

test("test_long_file_on_first_lap_gives_split", () => {
    // A long file on the first lap needs a split lap.
    assert.equal(selectLapAction(buildLapFacts({ splitFiles: ["a.ts"] }), buildLapState({})).action, LapActionName.Split);
});

*/
/* Out of use, user decision: a long file gets one split lap, then it is skipped. The loop does not stop for it.
test("test_same_split_files_after_a_split_lap_gives_stop", () => {
    // The last action was a split of the same files, in another order.
    const state = buildLapState({ lastSplitFiles: ["a.ts", "b.ts"] });
    const splitFiles = ["b.ts", "a.ts"];
    // The split lap changed nothing, so the loop stops.
    assert.equal(selectLapAction(buildLapFacts({ splitFiles }), state).action, LapActionName.Stop);
    // The input lists keep their order.
    assert.deepEqual(splitFiles, ["b.ts", "a.ts"]);
    assert.deepEqual(state.lastSplitFiles, ["a.ts", "b.ts"]);
});

test("test_other_split_files_after_a_split_lap_gives_split", () => {
    // A new long file needs another split lap.
    const state = buildLapState({ lastSplitFiles: ["a.ts"] });
    assert.equal(selectLapAction(buildLapFacts({ splitFiles: ["b.ts"] }), state).action, LapActionName.Split);
});
*/
/*

test("test_file_still_long_after_its_split_lap_is_not_split_again", () => {
    // a.ts already had its split lap and is still long
    const state = buildLapState({ triedSplitFiles: ["a.ts"] });
    const choice = selectLapAction(buildLapFacts({ splitFiles: ["a.ts"] }), state);
    // no second split lap, and no stop
    assert.notEqual(choice.action, LapActionName.Split);
    assert.notEqual(choice.action, LapActionName.Stop);
});

test("test_loop_goes_on_to_the_fix_lap_when_every_long_file_was_tried", () => {
    // two long files, both tried
    const state = buildLapState({ triedSplitFiles: ["a.ts", "b.ts"] });
    const choice = selectLapAction(buildLapFacts({ splitFiles: ["b.ts", "a.ts"] }), state);
    // lap 1 starts with the fix action
    assert.deepEqual([choice.action, choice.isLapStart], [LapActionName.Fix, true]);
});

test("test_debt_on_first_lap_gives_fix", () => {
    // No state yet, so the debt list is never the same and lap 1 starts.
    const choice = selectLapAction(buildLapFacts({ debtLines: [] }), buildLapState({}));
    assert.equal(choice.action, LapActionName.Fix);
    assert.equal(choice.isLapStart, true);
});

test("test_long_html_file_is_never_given_to_a_split_helper", () => {
    // one long .ts file and one long .html file, none tried
    const facts = buildLapFacts({ splitFiles: ["a.ts", "page.html"] });
    // only the .ts file is in the list to split
    assert.deepEqual(listUntriedSplitFiles(facts.splitFiles, buildLapState({})), ["a.ts"]);
});

test("test_long_css_file_is_never_given_to_a_split_helper", () => {
    // one long .ts file and one long .css file, none tried
    const facts = buildLapFacts({ splitFiles: ["style.css", "a.ts"] });
    // only the .ts file is in the list to split
    assert.deepEqual(listUntriedSplitFiles(facts.splitFiles, buildLapState({})), ["a.ts"]);
});

test("test_loop_goes_on_when_only_html_and_css_files_are_long", () => {
    // the first lap, and no long file can be split
    const choice = selectLapAction(buildLapFacts({ splitFiles: ["page.html", "style.css"] }), buildLapState({}));
    // lap 1 starts with the fix action, with no split action
    assert.deepEqual([choice.action, choice.isLapStart], [LapActionName.Fix, true]);
});

// Obsolete: the loop now compares the debt lines of two lap starts, not the totals of two fix laps.
*/
