// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { addAllFilesInCommit, createRepo, getReportPath, getSourceText, readRepoFile, executeBun, executeReportThenRename } from "./renameDebtTestHelper.ts";
import { assertNameBecomesNewNameAndPassesTheRealRule, assertNameHasNoGoodNameAndThrows, assertTheScriptThrowsAndChangesNothing } from "./renameListTestHelpers.ts";
import { addRename, getRuleFileName } from "./renameList.ts";
import { isGoodPythonFileName } from "../../debt-ratchet/debtPythonTestFile.ts";

test("test_diagram-parts.ts_becomes_diagramParts.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("diagram-parts.ts", "diagramParts.ts");
});
test("test_diagram-parts.test.ts_becomes_diagramParts.test.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("diagram-parts.test.ts", "diagramParts.test.ts");
});
test("test_my-HTML_file.v2.ts_becomes_myHTMLFile.v2.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("my-HTML_file.v2.ts", "myHTMLFile.v2.ts");
});
test("test_skillBodyEmitter.ts_becomes_skillBodyEmitter.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("skillBodyEmitter.ts", "skillBodyEmitter.ts");
});
test("test_HTMLParser.ts_becomes_htmlParser.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("HTMLParser.ts", "htmlParser.ts");
});
test("test_URL.ts_becomes_url.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("URL.ts", "url.ts");
});
test("test__private_helpers.ts_becomes_privateHelpers.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("_private_helpers.ts", "privateHelpers.ts");
});
test("test_step_2_run.d.ts_becomes_step2Run.d.ts_and_passes_the_real_rule", () => {
    assertNameBecomesNewNameAndPassesTheRealRule("step_2_run.d.ts", "step2Run.d.ts");
});

test("test_2-way.ts_has_no_good_name_and_throws", () => {
    assertNameHasNoGoodNameAndThrows("2-way.ts");
});
test("test_---.ts_has_no_good_name_and_throws", () => {
    assertNameHasNoGoodNameAndThrows("---.ts");
});
test("test_.hidden.ts_has_no_good_name_and_throws", () => {
    assertNameHasNoGoodNameAndThrows(".hidden.ts");
});

test("test_the_test_files_of_a_listed_file_are_renamed_one_time", () => {
    const sourceText = getSourceText();
    const repo = createRepo({ "a-b.ts": sourceText, "a-b.test.ts": `import "./a-b.ts";\n`, "tests/a-b.test.ts": `import "../a-b.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "aB.test.ts"), `import "./aB.ts";\n`);
    assert.equal(readRepoFile(repo, "tests/aB.test.ts"), `import "../aB.ts";\n`);
    assert.equal(existsSync(`${repo}/a-b.test.ts`), false);
});

test("test_after_the_script_a_new_report_has_no_file_name_items", () => {
    const sourceText = getSourceText();
    const repo = createRepo({ "a-b.ts": sourceText, "c_d.ts": sourceText, "Name.ts": sourceText });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readdirSync(repo).includes("name.ts"));
    // A change of letter case only: the script gives git the new name itself.
    const listed = spawnSync("git", ["ls-files"], { cwd: repo, encoding: "utf8" }).stdout.split("\n");
    assert.ok(listed.includes("name.ts"));
    assert.equal(listed.includes("Name.ts"), false);
    assert.equal(executeBun(repo, getReportPath()).status, 0);
    const logPath = readDebtPaths(repo).logPath;
    assert.equal(JSON.parse(readFileSync(logPath, "utf8")).isFileNameLayer, undefined);
    rmSync(logPath);
});

test("test_when_the_new_name_is_taken_the_script_throws_and_changes_nothing", () => {
    assertTheScriptThrowsAndChangesNothing({ "a-b.ts": getSourceText(), "aB.ts": "export const kept = 1;\n" });
});

// Out of use: files that share a new name are a group now. The loop gives it to an agent.
// function assertWhenTwoFilesGetTheSameNewNameTheScriptThrowsAndChangesNothing(): void {
//     assertTheScriptThrowsAndChangesNothing({ "a-b.ts": getSourceText(), "a_b.ts": getSourceText() });
// }
// test("test_when_two_files_get_the_same_new_name_the_script_throws_and_changes_nothing", assertWhenTwoFilesGetTheSameNewNameTheScriptThrowsAndChangesNothing);
test("test_when_two_files_get_the_same_new_name_the_script_keeps_both_and_changes_the_importers_not", () => {
    const files = { "a-b.ts": getSourceText(), "a_b.ts": getSourceText() };
    const repo = createRepo({ ...files, "importer.ts": `import "./a-b.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    for (const [path, text] of Object.entries(files))
        assert.equal(readRepoFile(repo, path), text);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./a-b.ts";\n`);
});

test("test_when_one_file_has_no_good_name_the_script_throws_and_changes_nothing", () => {
    assertTheScriptThrowsAndChangesNothing({ "a-b.ts": getSourceText(), "2-way.ts": getSourceText() });
});

test("test_a_python_name_with_underscores_becomes_camel_case", () => {
    // parse_debt_log.py becomes parseDebtLog.py
    assert.equal(getRuleFileName("parse_debt_log.py"), "parseDebtLog.py");
});
test("test_a_python_test_file_keeps_its_test_prefix", () => {
    // test_parse_debt_log.py becomes test_parseDebtLog.py
    assert.equal(getRuleFileName("test_parse_debt_log.py"), "test_parseDebtLog.py");
});
test("test_a_good_python_file_name_stays", () => {
    // __init__.py, __main__.py and parseDebtLog.py come back unchanged
    assert.equal(getRuleFileName("__init__.py"), "__init__.py");
    assert.equal(getRuleFileName("__main__.py"), "__main__.py");
    assert.equal(getRuleFileName("parseDebtLog.py"), "parseDebtLog.py");
});
test("test_a_private_python_name_loses_its_underscore", () => {
    // _helpers.py becomes helpers.py
    assert.equal(getRuleFileName("_helpers.py"), "helpers.py");
});
test("test_a_hyphen_python_name_becomes_camel_case", () => {
    // my-tool.py becomes myTool.py
    assert.equal(getRuleFileName("my-tool.py"), "myTool.py");
});
test("test_a_python_name_that_starts_with_a_digit_throws", () => {
    // 0001_initial.py throws with 'Rename it by hand'
    assert.throws(getRuleFileName.bind(null, "0001_initial.py"), /Rename it by hand/);
});
test("test_the_rename_list_keeps_the_test_prefix_of_a_python_file", () => {
    // addRename puts test_parseDebtLog.py in the list
    const renames = new Map<string, string>();
    addRename(renames, "/repo/test_parse_debt_log.py");
    assert.equal(renames.get("/repo/test_parse_debt_log.py"), "/repo/test_parseDebtLog.py");
});
test("test_a_python_name_with_an_inner_dot_passes_the_real_rule", () => {
    // my_tool.v2.py becomes myToolV2.py, which the file name rule accepts
    const newName = getRuleFileName("my_tool.v2.py");
    assert.equal(newName, "myToolV2.py");
    assert.ok(isGoodPythonFileName(newName));
});
test("test_a_python_test_file_with_an_inner_dot_passes_the_real_rule", () => {
    // test_my_tool.v2.py becomes test_myToolV2.py, which the file name rule accepts
    const newName = getRuleFileName("test_my_tool.v2.py");
    assert.equal(newName, "test_myToolV2.py");
    assert.ok(isGoodPythonFileName(newName));
});
