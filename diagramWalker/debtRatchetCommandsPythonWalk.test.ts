import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { readPromptTextOfWalk } from "./debtRenameWalkTestHelpers.ts";
import { listRepoFileNames, readRepoFileText } from "./applyCommandsTestHelpers.ts";
import { executeCommandsWalkStart, executeFixDebtNext, formatFileNamePicks, formatFunctionNamePicks, getBadPythonFileNameFiles, getBadPythonFunctionNameFiles } from "./debtRatchetCommandsWalkTestHelpers.ts";

test("test_a_python_file_name_pick_renames_the_file_its_test_file_and_an_import", { timeout: 300000 }, () => {
    // Scenario: the agent picks the stem aB with no test_, and the program adds test_ for the test file.
    const repo = createRepoWithFiles(getBadPythonFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsPythonFilePickWalk", repo);
    assert.match(firstStop.stdout, /The filename "a_b\.py"/);
    const secondStop = executeFixDebtNext("commandsPythonFilePickWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("a_b.py", "aB"), functionNamePicks: "[]" });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    const fileNames = listRepoFileNames(repo);
    assert.equal(fileNames.includes("aB.py"), true);
    assert.equal(fileNames.includes("test_aB.py"), true);
    assert.equal(readRepoFileText(repo, "importer.py").includes("from aB import getThing"), true);
});

test("test_a_python_file_name_pick_with_test_in_the_stem_reaches_the_agent_as_refused", { timeout: 300000 }, () => {
    // Scenario: the stem has test_, which the program adds itself, so the pick is refused. Another pick makes progress.
    const repo = createRepoWithFiles({ ...getBadPythonFileNameFiles(), "c_d.py": "def getOther():\n    return 2\n" });
    const firstStop = executeCommandsWalkStart("commandsPythonTestStemWalk", repo);
    const pickTexts = [JSON.stringify({ path: "a_b.py", newStem: "test_aB" }), JSON.stringify({ path: "c_d.py", newStem: "cD" })];
    const secondStop = executeFixDebtNext("commandsPythonTestStemWalk", firstStop.walkFolder, { fileNamePicks: pickTexts, functionNamePicks: "[]" });
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.match(secondStop.stdout, /"refusedFileNamePicks":\[\{[^\]]*without \\"test_\\"/);
    assert.equal(listRepoFileNames(repo).includes("cD.py"), true);
});

test("test_a_python_function_name_pick_renames_the_function_and_a_use", { timeout: 300000 }, () => {
    // Scenario: the agent hands back one function pick for functions.py, and the import of useFunctions.py changes too.
    const repo = createRepoWithFiles(getBadPythonFunctionNameFiles());
    const firstStop = executeCommandsWalkStart("commandsPythonFunctionPickWalk", repo);
    assert.equal(readPromptTextOfWalk(firstStop.stdout).includes("get_user_name"), true);
    const picks = { fileNamePicks: "[]", functionNamePicks: formatFunctionNamePicks("functions.py", "get_user_name", "getUserName", 1) };
    const secondStop = executeFixDebtNext("commandsPythonFunctionPickWalk", firstStop.walkFolder, picks);
    assert.equal(secondStop.status, 0, secondStop.stderr);
    assert.equal(readRepoFileText(repo, "functions.py").includes("def getUserName():"), true);
    assert.equal(readRepoFileText(repo, "useFunctions.py").includes("return getUserName()"), true);
});
