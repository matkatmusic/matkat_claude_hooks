// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { scanSourceText, listMessagesWithRuleId } from "../../debt-ratchet/lintRuleTestHelper.ts";
import { getCamelCaseFileName } from "./renameList.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { addAllFilesInCommit, createRepo, getReportPath, getSourceText, readRepoFile, executeBun, executeReportThenRename } from "./renameDebtTestHelper.ts";

function assertNameBecomesNewNameAndPassesTheRealRule(oldName: string, newName: string): void {
    assert.equal(getCamelCaseFileName(oldName), newName);
    assert.equal(listMessagesWithRuleId(scanSourceText(newName, getSourceText()), "check-file/filename-naming-convention").length, 0);
}

function assertNameHasNoGoodNameAndThrows(oldName: string): void {
    assert.throws(getCamelCaseFileName.bind(null, oldName), /no name/);
}

function assertTheTestFilesOfAListedFileAreRenamedOneTime(): void {
    const sourceText = getSourceText();
    const repo = createRepo({ "a-b.ts": sourceText, "a-b.test.ts": `import "./a-b.ts";\n`, "tests/a-b.test.ts": `import "../a-b.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "aB.test.ts"), `import "./aB.ts";\n`);
    assert.equal(readRepoFile(repo, "tests/aB.test.ts"), `import "../aB.ts";\n`);
    assert.equal(existsSync(`${repo}/a-b.test.ts`), false);
}

function assertAfterTheScriptANewReportHasNoFileNameItems(): void {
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
}

function assertTheScriptThrowsAndChangesNothing(files: Record<string, string>): void {
    const repo = createRepo({ ...files, "importer.ts": `import "./a-b.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.notEqual(run.status, 0);
    for (const [path, text] of Object.entries(files)) {
        assert.equal(readRepoFile(repo, path), text);
    }
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./a-b.ts";\n`);
}

function assertWhenTheNewNameIsTakenTheScriptThrowsAndChangesNothing(): void {
    assertTheScriptThrowsAndChangesNothing({ "a-b.ts": getSourceText(), "aB.ts": "export const kept = 1;\n" });
}

// Out of use: files that share a new name are a group now. The loop gives it to an agent.
// function assertWhenTwoFilesGetTheSameNewNameTheScriptThrowsAndChangesNothing(): void {
//     assertTheScriptThrowsAndChangesNothing({ "a-b.ts": getSourceText(), "a_b.ts": getSourceText() });
// }
function assertWhenTwoFilesGetTheSameNewNameTheScriptKeepsBothAndChangesTheImportersNot(): void {
    const files = { "a-b.ts": getSourceText(), "a_b.ts": getSourceText() };
    const repo = createRepo({ ...files, "importer.ts": `import "./a-b.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    for (const [path, text] of Object.entries(files))
        assert.equal(readRepoFile(repo, path), text);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./a-b.ts";\n`);
}

function assertWhenOneFileHasNoGoodNameTheScriptThrowsAndChangesNothing(): void {
    assertTheScriptThrowsAndChangesNothing({ "a-b.ts": getSourceText(), "2-way.ts": getSourceText() });
}

test("test_diagram-parts.ts_becomes_diagramParts.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "diagram-parts.ts", "diagramParts.ts"));
test("test_diagram-parts.test.ts_becomes_diagramParts.test.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "diagram-parts.test.ts", "diagramParts.test.ts"));
test("test_my-HTML_file.v2.ts_becomes_myHTMLFile.v2.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "my-HTML_file.v2.ts", "myHTMLFile.v2.ts"));
test("test_skillBodyEmitter.ts_becomes_skillBodyEmitter.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "skillBodyEmitter.ts", "skillBodyEmitter.ts"));
test("test_HTMLParser.ts_becomes_htmlParser.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "HTMLParser.ts", "htmlParser.ts"));
test("test_URL.ts_becomes_url.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "URL.ts", "url.ts"));
test("test__private_helpers.ts_becomes_privateHelpers.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "_private_helpers.ts", "privateHelpers.ts"));
test("test_step_2_run.d.ts_becomes_step2Run.d.ts_and_passes_the_real_rule", assertNameBecomesNewNameAndPassesTheRealRule.bind(null, "step_2_run.d.ts", "step2Run.d.ts"));

test("test_2-way.ts_has_no_good_name_and_throws", assertNameHasNoGoodNameAndThrows.bind(null, "2-way.ts"));
test("test_---.ts_has_no_good_name_and_throws", assertNameHasNoGoodNameAndThrows.bind(null, "---.ts"));
test("test_.hidden.ts_has_no_good_name_and_throws", assertNameHasNoGoodNameAndThrows.bind(null, ".hidden.ts"));

test("test_the_test_files_of_a_listed_file_are_renamed_one_time", assertTheTestFilesOfAListedFileAreRenamedOneTime);

test("test_after_the_script_a_new_report_has_no_file_name_items", assertAfterTheScriptANewReportHasNoFileNameItems);

test("test_when_the_new_name_is_taken_the_script_throws_and_changes_nothing", assertWhenTheNewNameIsTakenTheScriptThrowsAndChangesNothing);
// test("test_when_two_files_get_the_same_new_name_the_script_throws_and_changes_nothing", assertWhenTwoFilesGetTheSameNewNameTheScriptThrowsAndChangesNothing);
test("test_when_two_files_get_the_same_new_name_the_script_keeps_both_and_changes_the_importers_not", assertWhenTwoFilesGetTheSameNewNameTheScriptKeepsBothAndChangesTheImportersNot);
test("test_when_one_file_has_no_good_name_the_script_throws_and_changes_nothing", assertWhenOneFileHasNoGoodNameTheScriptThrowsAndChangesNothing);
