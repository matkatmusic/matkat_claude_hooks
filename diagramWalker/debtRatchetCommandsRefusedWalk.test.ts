import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { buildLongTypeScriptFileText, listRepoFileNames, readRepoFileText } from "./applyCommandsTestHelpers.ts";
import { executeCommandsWalkStart, executeFixDebtNext, formatFileNamePicks, formatFunctionNamePicks, getBadFileAndFunctionNameFiles, getTwoBadFileNameFiles } from "./debtRatchetCommandsWalkTestHelpers.ts";
import { executeWalker } from "./walkDiagramTestHelpers.ts";

test("test_a_refused_function_pick_reaches_the_agent_in_the_next_lap", { timeout: 300000 }, () => {
    // Scenario: the file pick renames other_name.ts, so the lap makes progress. The function pick has no verb in its new name.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsRefusedFunctionWalk", repo);
    const picks = { fileNamePicks: formatFileNamePicks("other_name.ts", "otherName"), functionNamePicks: formatFunctionNamePicks("bad_name.ts", "getThing", "thing", 1) };
    const secondStop = executeFixDebtNext("commandsRefusedFunctionWalk", firstStop.walkFolder, picks);
    // The next stop is B_FIX_DEBT, and it shows the refused pick with its reason.
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    assert.match(secondStop.stdout, /"refusedFunctionPicks":\[\{[^\]]*does not start with a verb/);
    assert.equal(readRepoFileText(repo, "bad_name.ts").includes("export function getThing()"), true);
});

test("test_a_refused_file_pick_reaches_the_agent_in_the_next_lap", { timeout: 300000 }, () => {
    // Scenario: one file pick is good and one breaks the naming rule. The good pick is the progress of the lap.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsRefusedFileWalk", repo);
    const pickTexts = [JSON.stringify({ path: "bad_name.ts", newStem: "bad_name2" }), JSON.stringify({ path: "other_name.ts", newStem: "otherName" })];
    const secondStop = executeFixDebtNext("commandsRefusedFileWalk", firstStop.walkFolder, { fileNamePicks: pickTexts, functionNamePicks: "[]" });
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    assert.match(secondStop.stdout, /"refusedFileNamePicks":\[\{[^\]]*naming rule/);
    assert.equal(listRepoFileNames(repo).includes("bad_name.ts"), true);
});

test("test_the_same_file_pick_handed_back_in_the_next_lap_reaches_the_agent_as_refused", { timeout: 300000 }, () => {
    // Scenario: lap 1 applies a pick. In lap 2 the agent hands it back with a new pick, and the old path is gone.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsSamePickWalk", repo);
    const secondStop = executeFixDebtNext("commandsSamePickWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("other_name.ts", "otherName"), functionNamePicks: "[]" });
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    const pickTexts = [JSON.stringify({ path: "other_name.ts", newStem: "otherName" }), JSON.stringify({ path: "bad_name.ts", newStem: "badName" })];
    const thirdStop = executeFixDebtNext("commandsSamePickWalk", firstStop.walkFolder, { fileNamePicks: pickTexts, functionNamePicks: "[]" });
    assert.equal(thirdStop.status, 0, thirdStop.stderr);
    assert.match(thirdStop.stdout, /"refusedFileNamePicks":\[\{[^\]]*does not exist/);
    assert.equal(listRepoFileNames(repo).includes("badName.ts"), true);
});

test("test_a_function_pick_for_the_new_path_of_a_renamed_file_reaches_the_agent_as_refused", { timeout: 300000 }, () => {
    // Scenario: the function pick names badName.ts, but the function picks apply before the file picks, so the path does not exist yet.
    const repo = createRepoWithFiles(getBadFileAndFunctionNameFiles());
    const firstStop = executeCommandsWalkStart("commandsNewPathWalk", repo);
    const picks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: formatFunctionNamePicks("badName.ts", "get_user_name", "getUserName", 1) };
    const secondStop = executeFixDebtNext("commandsNewPathWalk", firstStop.walkFolder, picks);
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.match(secondStop.stdout, /"refusedFunctionPicks":\[\{[^\]]*does not exist/);
    assert.equal(readRepoFileText(repo, "badName.ts").includes("export function get_user_name()"), true);
});

test("test_a_function_pick_for_the_old_file_of_a_moved_function_reaches_the_agent_as_refused", { timeout: 300000 }, () => {
    // Scenario: the walker split longFile.ts before the stop, and getValue4 now lives in longFilePart3.ts.
    const repo = createRepoWithFiles({ "longFile.ts": buildLongTypeScriptFileText() });
    const firstStop = executeCommandsWalkStart("commandsMovedFunctionWalk", repo);
    const picks = { fileNamePicks: "[]", functionNamePicks: formatFunctionNamePicks("longFile.ts", "getValue4", "getFourthValue", 184) };
    const secondStop = executeFixDebtNext("commandsMovedFunctionWalk", firstStop.walkFolder, picks);
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.match(secondStop.stdout, /"refusedFunctionPicks":\[\{/);
    assert.equal(readRepoFileText(repo, "longFilePart3.ts").includes("export function getValue4()"), true);
});

test("test_a_function_pick_for_the_new_file_of_a_split_renames_the_function", { timeout: 300000 }, () => {
    // Scenario: the same function pick names longFilePart3.ts, the new file of the split.
    const repo = createRepoWithFiles({ "longFile.ts": buildLongTypeScriptFileText() });
    const firstStop = executeCommandsWalkStart("commandsMovedNewPathWalk", repo);
    const picks = { fileNamePicks: "[]", functionNamePicks: formatFunctionNamePicks("longFilePart3.ts", "getValue4", "getFourthValue", 62) };
    const secondStop = executeFixDebtNext("commandsMovedNewPathWalk", firstStop.walkFolder, picks);
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.equal(readRepoFileText(repo, "longFilePart3.ts").includes("export function getFourthValue()"), true);
});

test("test_a_list_with_a_pick_object_is_refused_by_the_walker_and_changes_no_file", { timeout: 300000 }, () => {
    // Scenario: the walker takes only a text or a list of texts, so the walk stops before the program runs.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsObjectListWalk", repo);
    const objectPicks = { fileNamePicks: [{ path: "bad_name.ts", newStem: "badName" }], functionNamePicks: "[]" };
    const secondStop = executeWalker(["next", "commandsObjectListWalk", "B_FIX_DEBT", `values=${JSON.stringify(objectPicks)}`], firstStop.walkFolder);
    assert.notEqual(secondStop.status, 0);
    assert.match(secondStop.stderr, /must be a text or a list of texts/);
    assert.equal(listRepoFileNames(repo).includes("bad_name.ts"), true);
});

test("test_a_hand_back_with_a_missing_value_is_refused_by_the_walker_and_changes_no_file", { timeout: 300000 }, () => {
    // Scenario: the agent hands back only fileNamePicks. The walker throws, and no file changes.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsMissingValueWalk", repo);
    const picks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName") };
    const secondStop = executeWalker(["next", "commandsMissingValueWalk", "B_FIX_DEBT", `values=${JSON.stringify(picks)}`], firstStop.walkFolder);
    assert.notEqual(secondStop.status, 0);
    assert.match(secondStop.stderr, /functionNamePicks/);
    assert.equal(listRepoFileNames(repo).includes("bad_name.ts"), true);
});
