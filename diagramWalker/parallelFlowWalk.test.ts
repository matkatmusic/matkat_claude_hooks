import { test, type TestContext } from "node:test";
import { strict as assert } from "node:assert";
// import { createWalkBed, executeMainLoopWalk, writeSuiteScript } from "./parallelFlowWalkTestHelpers.ts";
import { buildRepoTexts, createWalkBed, executeMainLoopWalk, getBadShapeText, getCleanText, writeSuiteScript } from "./parallelFlowWalkTestHelpers.ts";

// buildTestText, buildRepoTexts, getCleanText and getBadShapeText are now in parallelFlowWalkTestHelpers.ts.
// function buildTestText(testName: string): string {
//     return `import { test } from "node:test";\n\ntest("${testName}", () => {});\n`;
// }
//
// // One source file with its test file, in a repo whose suite passes.
// function buildRepoTexts(sourceName: string, sourceText: string): Record<string, string> {
//     return {
//         [`${sourceName}.ts`]: sourceText,
//         [`${sourceName}.test.ts`]: buildTestText(`test_${sourceName}`),
//         "package.json": '{"scripts":{"test":"true"}}\n',
//     };
// }
//
// function getCleanText(): string {
//     return "export function getValue(): number {\n    return 1;\n}\n";
// }
//
// function getBadShapeText(): string {
//     // Two assigns, so the only debt is the variable with no first value.
//     return "export function getValue(): number {\n    let value: number;\n    value = 1;\n    value = value + 1;\n    return value;\n}\n";
// }

test("test_the_walk_of_a_repo_with_no_debt_ends_done_with_no_job", { timeout: 600000 }, (t: TestContext) => {
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", getCleanText()), {});
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
    assert.deepEqual(outcome.jobs, []);
});

test("test_the_walk_gives_one_job_for_a_function_level_type_and_ends_done", { timeout: 600000 }, (t: TestContext) => {
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", getBadShapeText()), { "codeShape alpha.ts": { text: getCleanText() } });
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
    assert.deepEqual(outcome.jobs, ["codeShape alpha.ts"]);
});

test("test_the_walk_renames_a_file_before_it_gives_function_level_jobs", { timeout: 600000 }, (t: TestContext) => {
    const fixes = { "fileName bad_name.ts": { filePicks: [{ newStem: "goodName" }] }, "codeShape goodName.ts": { text: getCleanText() } };
    const walkBed = createWalkBed(t, buildRepoTexts("bad_name", getBadShapeText()), fixes);
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
    // The test file has a bad name too. Its job runs first and holds the pair.
    assert.deepEqual(outcome.jobs, ["fileName bad_name.test.ts", "fileName bad_name.ts", "codeShape goodName.ts"]);
});

test("test_the_walk_applies_the_function_name_picks_before_the_next_log", { timeout: 600000 }, (t: TestContext) => {
    const sourceText = "export function value_of(): number {\n    return 1;\n}\n";
    // const fixes = { "functionName alpha.ts": { functionPicks: [{ oldName: "value_of", newName: "getValue" }] } };
    const fixes = { "functionName alpha.ts": { functionPicks: [{ oldName: "value_of", newName: "getValue", line: 1 }] } };
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", sourceText), fixes);
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
    assert.deepEqual(outcome.jobs, ["functionName alpha.ts"]);
});

test("test_the_walk_repairs_a_file_that_does_not_parse_first", { timeout: 600000 }, (t: TestContext) => {
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", "export function getValue(: number {\n"), { "fileDoesNotParse alpha.ts": { text: getCleanText() } });
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
    assert.equal(outcome.jobs[0], "fileDoesNotParse alpha.ts");
});

test("test_the_walk_tries_an_unfixed_debt_one_more_time_then_ends_done", { timeout: 600000 }, (t: TestContext) => {
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", getBadShapeText()), {});
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
    assert.deepEqual(outcome.jobs, ["codeShape alpha.ts", "codeShape alpha.ts"]);
});

test("test_the_walk_stops_after_20_tries_to_repair_tests_that_still_fail", { timeout: 600000 }, (t: TestContext) => {
    // Step 1: each run of the suite fails with a new test name.
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", getCleanText()), {});
    writeSuiteScript(walkBed, '"test_number_" + runNumber');
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_EXIT_TESTS_STILL_FAIL", outcome.output);
    assert.equal(outcome.jobs.length, 19, outcome.jobs.join(", "));
});

test("test_a_test_that_fails_again_after_a_repair_does_not_stop_the_walk", { timeout: 600000 }, (t: TestContext) => {
    // Step 1: the suite fails, passes after the repair, then fails the same way one more time.
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", getCleanText()), {});
    writeSuiteScript(walkBed, 'runNumber === 1 || runNumber === 3 ? "test_alpha" : ""');
    const outcome = executeMainLoopWalk(walkBed);
    assert.equal(outcome.endBlock, "B_NEW_9", outcome.output);
});

test("test_a_repair_that_changes_no_file_ends_the_walk_with_tests_still_fail", { timeout: 600000 }, (t: TestContext) => {
    // Step 1: the suite always fails the same way, and the helper changes no file.
    const walkBed = createWalkBed(t, buildRepoTexts("alpha", getCleanText()), { "failingTest alpha.test.ts": { changesNoFile: true } });
    writeSuiteScript(walkBed, '"test_alpha"');
    const outcome = executeMainLoopWalk(walkBed);
    // Step 2: the walk ends. It does not loop without end.
    assert.equal(outcome.endBlock, "B_EXIT_TESTS_STILL_FAIL", outcome.output);
});

test("test_an_unfixed_file_name_does_not_stop_the_work_of_later_types",{ timeout: 600000 }, (t: TestContext) => {
    // Step 1: the helper picks no new file name. The file also has a function-level debt.
    const walkBed = createWalkBed(t, buildRepoTexts("bad_name", getBadShapeText()), { "codeShape bad_name.ts": { text: getCleanText() } });
    const outcome = executeMainLoopWalk(walkBed);
    // Step 2: the function-level debt still gets a job.
    assert.ok(outcome.jobs.includes("codeShape bad_name.ts"), `${outcome.jobs.join(", ")}\n${outcome.output}`);
});
