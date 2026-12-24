import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createFailingTestsRepo, createFunctionPicksRepo, executeFixCodeNext, executeFixTestsWalkStart, formatPicksText, getFunctionPicksFiles, readRepoFileText } from "./functionNamePicksWalkTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_fix_tests_no_rules_diagram_has_no_problem_and_no_warning", () => {
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixTestsNoRules.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_walk_stops_at_the_fix_code_block_and_asks_for_the_picks", { timeout: 300000 }, () => {
    // Scenario: the first stop of the walk is B_FIX_CODE, and the rename result of the first lap is empty.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksFirstStopWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_CODE/);
    assert.match(firstStop.stdout, /functionNamePicks/);
    assert.doesNotMatch(firstStop.stdout, /\{functionNameResult\}/);
});

test("test_a_pick_renames_the_function_in_its_file_and_in_the_file_that_uses_it", { timeout: 300000 }, () => {
    // Scenario: the agent hands back one pick, and B_APPLY_FUNCTION_NAME_PICKS renames getValue in a.ts and b.ts.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksRenameWalk", repo);
    // const picksText = formatPicksText([{ path: join(repo, "a.ts"), oldName: "getValue", newName: "readValue" }]);
    const picksText = formatPicksText([{ path: join(repo, "a.ts"), oldName: "getValue", newName: "readValue", line: 1 }]);
    const lastStop = executeFixCodeNext("picksRenameWalk", firstStop.walkFolder, picksText);
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.equal(readRepoFileText(repo, "a.ts").includes("export function readValue()"), true);
    assert.equal(readRepoFileText(repo, "b.ts").includes("return readValue();"), true);
    assert.match(lastStop.stdout, /end: complete/);
});

test("test_the_leftover_lines_of_a_pick_reach_the_agent_in_the_next_lap", { timeout: 300000 }, () => {
    // Scenario: the tests still fail after the pick, so the walk stops at B_FIX_CODE again and prints the program output.
    const repo = createFailingTestsRepo();
    const firstStop = executeFixTestsWalkStart("picksLeftoverWalk", repo);
    // const picksText = formatPicksText([{ path: join(repo, "a.ts"), oldName: "getValue", newName: "readValue" }]);
    const picksText = formatPicksText([{ path: join(repo, "a.ts"), oldName: "getValue", newName: "readValue", line: 1 }]);
    const secondStop = executeFixCodeNext("picksLeftoverWalk",firstStop.walkFolder, picksText);
    assert.match(secondStop.stdout, /block: B_FIX_CODE/);
    assert.match(secondStop.stdout, /"changedFiles":2/);
    assert.match(secondStop.stdout, /leftover: b\.ts:6:/);
});

test("test_a_refused_pick_reaches_the_agent_in_the_next_lap_with_its_refusal_line", { timeout: 300000 }, () => {
    // Scenario: a new name with a quote and a line break is refused, and the refusal is in the next stop.
    const repo = createFailingTestsRepo();
    const firstStop = executeFixTestsWalkStart("picksRefusedWalk", repo);
    // const picksText = formatPicksText([{ path: join(repo, "a.ts"), oldName: "getValue", newName: 'read"V\nalue' }]);
    const picksText = formatPicksText([{ path: join(repo, "a.ts"), oldName: "getValue", newName: 'read"V\nalue', line: 1 }]);
    const secondStop = executeFixCodeNext("picksRefusedWalk", firstStop.walkFolder, picksText);
    assert.match(secondStop.stdout, /block: B_FIX_CODE/);
    assert.match(secondStop.stdout, /does not start with a verb/);
    assert.equal(readRepoFileText(repo, "a.ts"), getFunctionPicksFiles()["a.ts"]);
});

test("test_a_relative_path_in_a_pick_is_read_in_the_repo_folder", { timeout: 300000 }, () => {
    // Scenario: the pick names a.ts with no folder, and the program reads it in the repo of the walk, not in the diagrams folder.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksRelativeWalk", repo);
    // const picksText = formatPicksText([{ path: "a.ts", oldName: "getValue", newName: "readValue" }]);
    const picksText = formatPicksText([{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }]);
    const lastStop = executeFixCodeNext("picksRelativeWalk", firstStop.walkFolder, picksText);
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.equal(readRepoFileText(repo, "a.ts").includes("export function readValue()"), true);
    assert.equal(readRepoFileText(repo, "b.ts").includes("return readValue();"), true);
});

test("test_an_empty_list_changes_no_file_and_the_walk_goes_on",{ timeout: 300000 }, () => {
    // Scenario: the agent hands back the text [], no file changes, and the tests pass.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksEmptyWalk", repo);
    const lastStop = executeFixCodeNext("picksEmptyWalk", firstStop.walkFolder, "[]");
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.equal(readRepoFileText(repo, "a.ts"), getFunctionPicksFiles()["a.ts"]);
    assert.equal(readRepoFileText(repo, "b.ts"), getFunctionPicksFiles()["b.ts"]);
    assert.match(lastStop.stdout, /end: complete/);
});

test("test_a_real_empty_list_changes_no_file_and_the_walk_goes_on", { timeout: 300000 }, () => {
    // Scenario: the agent hands back the JSON list [] itself, not a text. The program gets an empty argument.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksRealEmptyWalk", repo);
    const lastStop = executeFixCodeNext("picksRealEmptyWalk", firstStop.walkFolder, []);
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.equal(readRepoFileText(repo, "a.ts"), getFunctionPicksFiles()["a.ts"]);
    assert.match(lastStop.stdout, /end: complete/);
});

test("test_a_real_list_with_one_pick_object_is_refused_by_the_walker_and_changes_no_file", { timeout: 300000 }, () => {
    // Scenario: the walker takes only a text or a list of texts, so a pick object in the list stops the walk before the program runs.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksOneObjectWalk", repo);
    // const lastStop = executeFixCodeNext("picksOneObjectWalk", firstStop.walkFolder, [{ path: "a.ts", oldName: "getValue", newName: "readValue" }]);
    const lastStop = executeFixCodeNext("picksOneObjectWalk", firstStop.walkFolder, [{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }]);
    assert.notEqual(lastStop.status, 0);
    assert.match(lastStop.stderr, /must be a text or a list of texts/);
    assert.equal(readRepoFileText(repo, "a.ts"), getFunctionPicksFiles()["a.ts"]);
});

test("test_a_real_list_with_two_pick_objects_is_refused_by_the_walker_and_changes_no_file", { timeout: 300000 }, () => {
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksTwoObjectsWalk", repo);
    // const picks = [{ path: "a.ts", oldName: "getValue", newName: "readValue" }, { path: "a.ts", oldName: "getOther", newName: "readOther" }];
    const picks = [{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }, { path: "a.ts", oldName: "getOther", newName: "readOther", line: 4 }];
    const lastStop = executeFixCodeNext("picksTwoObjectsWalk", firstStop.walkFolder, picks);
    assert.notEqual(lastStop.status, 0);
    assert.match(lastStop.stderr, /must be a text or a list of texts/);
    assert.equal(readRepoFileText(repo, "a.ts"), getFunctionPicksFiles()["a.ts"]);
});

test("test_a_list_of_texts_with_one_pick_in_json_on_each_text_renames_both_functions", { timeout: 300000 }, () => {
    // Scenario: the walker joins the texts with line breaks, so the program gets one pick on each line.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksTextListWalk", repo);
    // const pickTexts = [JSON.stringify({ path: "a.ts", oldName: "getValue", newName: "readValue" }), JSON.stringify({ path: "a.ts", oldName: "getOther", newName: "readOther" })];
    const pickTexts = [JSON.stringify({ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }), JSON.stringify({ path: "a.ts", oldName: "getOther", newName: "readOther", line: 4 })];
    const lastStop = executeFixCodeNext("picksTextListWalk", firstStop.walkFolder, pickTexts);
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.equal(readRepoFileText(repo, "a.ts").includes("export function readValue()"), true);
    assert.equal(readRepoFileText(repo, "a.ts").includes("export function readOther()"), true);
    assert.equal(readRepoFileText(repo, "b.ts").includes("return readValue();"), true);
});

test("test_a_list_of_texts_that_split_one_json_list_over_lines_renames_the_function", { timeout: 300000 }, () => {
    // Scenario: the lines of a pretty JSON list are the texts of the list.
    const repo = createFunctionPicksRepo();
    const firstStop = executeFixTestsWalkStart("picksSplitListWalk", repo);
    // const prettyLines = JSON.stringify([{ path: "a.ts", oldName: "getValue", newName: "readValue" }], null, 2).split("\n");
    const prettyLines = JSON.stringify([{ path: "a.ts", oldName: "getValue", newName: "readValue", line: 1 }], null, 2).split("\n");
    const lastStop = executeFixCodeNext("picksSplitListWalk", firstStop.walkFolder, prettyLines);
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.equal(readRepoFileText(repo, "b.ts").includes("return readValue();"), true);
});
