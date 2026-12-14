// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
import { getReportPath, getSourceText, addAllFilesInCommit, createRepo, readGitOutput, readRepoFile, executeBun, executeReportThenRename } from "./renameDebtTestHelper.ts";
// import { listGroupLines, listTypeScriptFileNames } from "./renameDebtFilesTestHelpers.ts";
import { listNameGroups, listTypeScriptFileNames } from "./renameDebtFilesTestHelpers.ts";

test("test_the_script_throws_for_a_log_that_is_not_a_file_name_log", () => {
    const repo = createRepo({ "goodName.ts": getSourceText() });
    assert.notEqual(executeReportThenRename(repo).status, 0);
});

// Obsolete: startLap.ts renames the files, so the skill body has no rename step.

test("test_the_workflow_writer_throws_for_a_file_name_log_and_writes_no_fix_prompt", () => {
    // The log that the real report writes for a repo with one bad file name.
    const repo = createRepo({ "diagram-parts.ts": getSourceText() });
    assert.equal(executeBun(repo, getReportPath()).status, 0);
    const { logPath } = readDebtPaths(repo);
    const fixFiles = Object.keys(JSON.parse(readFileSync(logPath, "utf8")).files);
    function writeFixWorkflowCopyForNameLog(): void {
        writeFixWorkflowCopy(1, 1, repo, logPath, fixFiles);
    }
    assert.throws(writeFixWorkflowCopyForNameLog, /renameDebtFiles/);
    assert.equal(existsSync(getPromptsFolder(repo)), false);
    rmSync(logPath);
});

test("test_git_gets_the_new_names_of_a_letter_case_renamed_file_and_its_test_files", () => {
    const repo = createRepo({ "Name.ts": getSourceText(), "Name.test.ts": getSourceText(), "tests/Name.test.ts": getSourceText() });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["name.test.ts", "name.ts", "tests/name.test.ts"]);
});

test("test_a_rename_with_nothing_left_needs_no_agent", () => {
    const run = executeReportThenRename(createRepo({ "Name.ts": getSourceText() }));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).needsAgent, false);
});

test("test_a_rename_that_changes_more_than_letter_case_is_not_staged", () => {
    const repo = createRepo({ "a-b.ts": getSourceText() });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["a-b.ts"]);
    assert.deepEqual(readGitOutput(repo, ["diff", "--cached", "--name-only"]), []);
});

test("test_an_untracked_letter_case_rename_changes_only_the_disk", () => {
    const repo = createRepo({ "Name.ts": getSourceText() });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listTypeScriptFileNames(repo), ["name.ts"]);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), []);
});

test("test_a_file_that_git_knows_by_the_new_name_gets_only_a_disk_rename", () => {
    const repo = createRepo({ "name.ts": getSourceText() });
    addAllFilesInCommit(repo);
    renameSync(`${repo}/name.ts`, `${repo}/Name.ts`);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readdirSync(repo).includes("name.ts"));
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["name.ts"]);
});

test("test_the_staged_text_of_a_letter_case_renamed_file_stays_the_old_text", () => {
    const repo = createRepo({ "Name.ts": `import "./a-b.ts";\n`, "a-b.ts": getSourceText() });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "name.ts"), `import "./aB.ts";\n`);
    assert.deepEqual(readGitOutput(repo, ["show", ":name.ts"]), [`import "./a-b.ts";`]);
});

test("test_a_letter_case_rename_in_a_submodule_is_staged_in_the_submodule", () => {
    const inner = createRepo({ "Name.ts": getSourceText() });
    addAllFilesInCommit(inner);
    const repo = createRepo({ "importer.ts": `import "./sub/Name.ts";\n` });
    readGitOutput(repo, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"]);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(`${repo}/sub`, ["ls-files"]), ["name.ts"]);
});

test("test_path_written_from_the_submodule_top_gets_the_new_name", () => {
    const inner = createRepo({ "src/old_name.ts": getSourceText(), "other/holder.ts": `export const path = "src/old_name.ts";\n` });
    addAllFilesInCommit(inner);
    const repo = createRepo({});
    readGitOutput(repo, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"]);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "sub/other/holder.ts"), `export const path = "src/oldName.ts";\n`);
});

test("test_files_with_the_same_new_name_do_not_stop_the_rename", () => {
    // Scenario: a_b.ts and a-b.ts both become aB.ts. The script renames c-d.ts, keeps the two files, and prints the group.
    const repo = createRepo({ "a_b.ts": getSourceText(), "a-b.ts": getSourceText(), "c-d.ts": getSourceText() });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listTypeScriptFileNames(repo).sort(), ["a-b.ts", "a_b.ts", "cD.ts"]);
    // const groupLines = listGroupLines(run.stdout);
    // assert.equal(groupLines.length, 1);
    // const group = JSON.parse(groupLines[0].slice("name group: ".length));
    const nameGroups = listNameGroups(run.stdout);
    assert.equal(nameGroups.length, 1);
    const group = nameGroups[0];
    assert.deepEqual(group.listedPaths.sort(), [`${repo}/a-b.ts`, `${repo}/a_b.ts`]);
    assert.deepEqual(group.newPaths, [`${repo}/aB.ts`]);
});

test("test_rename_program_prints_one_json_answer", () => {
    // the workflow reads the answer of the program as one JSON object
    const repo = createRepo({ "bad_name.ts": getSourceText(), "user.ts": `import "./bad_name.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.startsWith("{"), run.stdout);
    assert.deepEqual(JSON.parse(run.stdout).nameGroups, []);
    assert.equal(readRepoFile(repo, "user.ts"), `import "./badName.ts";\n`);
});

test("test_the_script_throws_when_the_git_rename_fails", () => {
    const repo = createRepo({ "Name.ts": getSourceText() });
    addAllFilesInCommit(repo);
    writeFileSync(`${repo}/.git/index.lock`, "");
    const run = executeReportThenRename(repo);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /git mv .*failed/);
});
