import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { buildLongPythonFileText, buildLongTypeScriptFileText, listRepoFileNames, readRepoFileText } from "./applyCommandsTestHelpers.ts";
import { buildOneLongFunctionFileText, buildTestFileText, executeCommandsWalkStart, executeFixDebtNext, formatFileNamePicks } from "./debtRatchetCommandsWalkTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_commands_run_diagram_has_no_problem_and_no_warning", () => {
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunCommands.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_commands_fix_debt_diagram_has_no_problem_and_no_warning", () => {
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtCommands.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_a_long_file_is_split_by_the_walker_before_the_agent_gets_the_stop", { timeout: 300000 }, () => {
    // Scenario: a repo has one long file. The walk stops at B_FIX_DEBT and the agent has done nothing.
    const repo = createRepoWithFiles({ "a.ts": buildLongTypeScriptFileText() });
    const firstStop = executeCommandsWalkStart("commandsSplitWalk", repo);
    assert.equal(firstStop.status, 0, firstStop.stderr);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    // The walker has cut the file: the new files are in the repo, and the old file is shorter.
    assert.equal(listRepoFileNames(repo).includes("aPart2.ts"), true);
    assert.equal(readRepoFileText(repo, "a.ts").length < buildLongTypeScriptFileText().length, true);
    // The stop lists the new files, and it has no command line for the split.
    assert.match(firstStop.stdout, /"newFiles":\["[^"]*aPart2\.ts"/);
    assert.doesNotMatch(firstStop.stdout, /Run: bun/);
});

test("test_a_file_that_the_program_cannot_cut_reaches_the_agent_in_left_files", { timeout: 300000 }, () => {
    // Scenario: one function is longer than the line limit, so the program cannot cut the file.
    const repo = createRepoWithFiles({ "big.ts": buildOneLongFunctionFileText() });
    const firstStop = executeCommandsWalkStart("commandsLeftWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    // The file is in leftFiles, the file is not changed, and the stop holds the words for a split by hand.
    assert.match(firstStop.stdout, new RegExp(`"leftFiles":\\["${join(repo, "big.ts")}"\\]`));
    assert.equal(readRepoFileText(repo, "big.ts"), buildOneLongFunctionFileText());
    assert.match(firstStop.stdout, new RegExp(`Split the file ${join(repo, "big.ts")} into files`));
});

test("test_a_long_file_with_a_bad_name_is_not_split_in_the_first_lap", { timeout: 300000 }, () => {
    // Scenario: the debt report lists the name item first, so the walker has no file to split yet.
    const repo = createRepoWithFiles({ "long_file.ts": buildLongTypeScriptFileText() });
    const firstStop = executeCommandsWalkStart("commandsBadNameLongWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.match(firstStop.stdout, /The filename "long_file\.ts"/);
    assert.match(firstStop.stdout, /"newFiles":\[\],"leftFiles":\[\]/);
    assert.equal(readRepoFileText(repo, "long_file.ts"), buildLongTypeScriptFileText());
});

test("test_a_long_file_with_a_bad_name_is_split_in_the_lap_after_the_file_pick", { timeout: 300000 }, () => {
    // Scenario: the file pick renames the long file, and the next lap splits it.
    const repo = createRepoWithFiles({ "long_file.ts": buildLongTypeScriptFileText(), "long_file.test.ts": buildTestFileText("test_value", "getValue1", "./long_file.ts") });
    const firstStop = executeCommandsWalkStart("commandsBadNameSplitWalk", repo);
    const secondStop = executeFixDebtNext("commandsBadNameSplitWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("long_file.ts", "longFile"), functionNamePicks: "[]" });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    // The renamed file is cut, and its new files have good names.
    assert.equal(listRepoFileNames(repo).includes("longFilePart2.ts"), true);
    assert.match(secondStop.stdout, /"newFiles":\["[^"]*longFilePart2\.ts"/);
});

test("test_a_long_python_file_is_split_by_the_walker_before_the_agent_gets_the_stop", { timeout: 300000 }, () => {
    // Scenario: a Python repo has one long file. The walker cuts it with no agent command.
    const repo = createRepoWithFiles({ "getValue.py": buildLongPythonFileText() });
    const firstStop = executeCommandsWalkStart("commandsPythonSplitWalk", repo);
    assert.equal(firstStop.status, 0, firstStop.stderr);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.match(firstStop.stdout, /"newFiles":\["[^"]*\.py"\]/);
    assert.equal(readRepoFileText(repo, "getValue.py").length < buildLongPythonFileText().length, true);
});
