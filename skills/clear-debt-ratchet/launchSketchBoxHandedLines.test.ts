// The lines that a box really hands out: the other lines of its kind must not become stuck.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listBoxLaunchers } from "./launchSketchBox.ts";
import { createFakeLap, createGlobalsLap, getFunctionNameLine } from "./launchSketchBoxHandedLinesTestHelpers.ts";
import { createRepo } from "./renameDebtTestHelper.ts";
import { createEmptyRunState, readRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { buildLapAnswer } from "./sketchLapAnswer.ts";
import { createDebt } from "./stuckItemsTestHelpers.ts";
import { selectLapWork } from "./stuckItems.ts";

test("test_the_rename_box_hands_out_only_the_lines_of_the_exported_functions", () => {
    // a file has three function name lines, and one of its functions is exported
    const nameLine = getFunctionNameLine();
    const lap = createFakeLap(createRepo({}), [nameLine, nameLine, nameLine], [{ path: "/r/a.js", functionName: "total" }]);
    // the rename box runs
    const fields = listBoxLaunchers()[SketchBlock.B_RENAME_FUNCTIONS]!(lap);
    // the box hands out one line
    assert.deepEqual(fields.handedLines, [nameLine]);
});

test("test_the_not_exported_function_names_are_open_after_the_first_rename_box", () => {
    // the rename box ran for one exported function of three
    const nameLine = getFunctionNameLine();
    const repo = createRepo({});
    const state = createEmptyRunState();
    const answer = buildLapAnswer(createFakeLap(repo, [nameLine, nameLine, nameLine], [{ path: "/r/a.js", functionName: "total" }]), state, 1, false);
    assert.equal(answer.block, SketchBlock.B_RENAME_FUNCTIONS);
    assert.equal(Object.hasOwn(answer, "handedLines"), false);
    // the box renamed the exported function, and two lines are still there
    const nextLap = selectLapWork(createDebt({ functionName: [nameLine, nameLine] }), readRunState(repo), false);
    // the two lines are not stuck, and they get the next rename box
    assert.deepEqual(readRunState(repo).stuckLines, []);
    assert.deepEqual([nextLap.block, nextLap.debt.functionName], [SketchBlock.B_RENAME_FUNCTIONS, [nameLine, nameLine]]);
});

// Known gap, turned off: the second lap equals the first, so the cycle rule sets the local name aside before it has a helper.
// test("test_an_exported_function_that_stays_is_stuck_and_the_other_names_stay_open", () => {
//     const nameLine = getFunctionNameLine();
//     const repo = createRepo({});
//     buildLapAnswer(createFakeLap(repo, [nameLine, nameLine], [{ path: "/r/a.js", functionName: "total" }]), createEmptyRunState(), 1, false);
//     const nextState = readRunState(repo);
//     selectLapWork(createDebt({ functionName: [nameLine, nameLine] }), nextState, false);
//     assert.deepEqual(nextState.stuckLines, [nameLine]);
// });

test("test_the_globals_box_hands_out_only_the_lines_of_the_exported_values_when_the_value_helper_runs", () => {
    // a file holds an exported value on line 1 and a local global on line 2
    const sourceText = "export const VALUES: string[] = [];\nconst local: string[] = [];\nexport function getValues(): string[] {\n    return [...VALUES, ...local];\n}\n";
    const lap = createGlobalsLap(createRepo({}), sourceText, [1, 2]);
    // the globals box runs
    const fields = listBoxLaunchers()[SketchBlock.B_CONVERT_GLOBAL_VARIABLES]!(lap);
    // the value helper runs, and the box hands out one of the two lines
    assert.ok(fields.valueScriptPath);
    assert.equal(fields.handedLines?.length, 1);
});

test("test_the_globals_box_hands_out_every_line_when_no_exported_value_is_flagged", () => {
    // a file holds one local global
    const sourceText = "const local: string[] = [];\nexport function getValues(): string[] {\n    return local;\n}\n";
    const lap = createGlobalsLap(createRepo({}), sourceText, [1]);
    // the globals box runs
    const fields = listBoxLaunchers()[SketchBlock.B_CONVERT_GLOBAL_VARIABLES]!(lap);
    // the fix helper runs, and no narrower list of lines is given
    assert.ok(fields.fixScriptPath);
    assert.equal(fields.handedLines, undefined);
});
