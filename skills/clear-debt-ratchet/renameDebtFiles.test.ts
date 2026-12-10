// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
import { getReportPath, getSourceText, addAllFilesInCommit, createRepo, readGitOutput, readRepoFile, executeBun, executeReportThenRename } from "./renameDebtTestHelper.ts";

function assertScriptThrowsForLogThatIsNotFileNameLog(): void {
    const repo = createRepo({ "goodName.ts": getSourceText() });
    assert.notEqual(executeReportThenRename(repo).status, 0);
}
test("test_the_script_throws_for_a_log_that_is_not_a_file_name_log", assertScriptThrowsForLogThatIsNotFileNameLog);

// The log that the real report writes for a repo with one bad file name.
function writeRealNameLog(): { repo: string; logPath: string } {
    const repo = createRepo({ "diagram-parts.ts": getSourceText() });
    assert.equal(executeBun(repo, getReportPath()).status, 0);
    return { repo, logPath: readDebtPaths(repo).logPath };
}

// Obsolete: startLap.ts renames the files, so the skill body has no rename step.

function assertWorkflowWriterThrowsForFileNameLog(): void {
    const { repo, logPath } = writeRealNameLog();
    const fixFiles = Object.keys(JSON.parse(readFileSync(logPath, "utf8")).files);
    function writeFixWorkflowCopyForNameLog(): void {
        writeFixWorkflowCopy(1, 1, repo, logPath, fixFiles);
    }
    assert.throws(writeFixWorkflowCopyForNameLog, /renameDebtFiles/);
    assert.equal(existsSync(getPromptsFolder(repo)), false);
    rmSync(logPath);
}
test("test_the_workflow_writer_throws_for_a_file_name_log_and_writes_no_fix_prompt", assertWorkflowWriterThrowsForFileNameLog);

function assertGitGetsNewNamesOfLetterCaseRenamedFiles(): void {
    const repo = createRepo({ "Name.ts": getSourceText(), "Name.test.ts": getSourceText(), "tests/Name.test.ts": getSourceText() });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["name.test.ts", "name.ts", "tests/name.test.ts"]);
}
test("test_git_gets_the_new_names_of_a_letter_case_renamed_file_and_its_test_files", assertGitGetsNewNamesOfLetterCaseRenamedFiles);

function assertRenameBeyondLetterCaseIsNotStaged(): void {
    const repo = createRepo({ "a-b.ts": getSourceText() });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["a-b.ts"]);
    assert.deepEqual(readGitOutput(repo, ["diff", "--cached", "--name-only"]), []);
}
test("test_a_rename_that_changes_more_than_letter_case_is_not_staged", assertRenameBeyondLetterCaseIsNotStaged);

function listTypeScriptFileNames(folder: string): string[] {
    const typeScriptFileNames: string[] = [];
    for (const name of readdirSync(folder)) {
        const isTypeScriptFile = name.endsWith(".ts");
        if (isTypeScriptFile)
            typeScriptFileNames.push(name);
    }
    return typeScriptFileNames;
}

function assertUntrackedLetterCaseRenameChangesOnlyDisk(): void {
    const repo = createRepo({ "Name.ts": getSourceText() });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listTypeScriptFileNames(repo), ["name.ts"]);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), []);
}
test("test_an_untracked_letter_case_rename_changes_only_the_disk", assertUntrackedLetterCaseRenameChangesOnlyDisk);

function assertFileKnownByNewNameGetsOnlyDiskRename(): void {
    const repo = createRepo({ "name.ts": getSourceText() });
    addAllFilesInCommit(repo);
    renameSync(`${repo}/name.ts`, `${repo}/Name.ts`);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readdirSync(repo).includes("name.ts"));
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["name.ts"]);
}
test("test_a_file_that_git_knows_by_the_new_name_gets_only_a_disk_rename", assertFileKnownByNewNameGetsOnlyDiskRename);

function assertStagedTextOfRenamedFileStaysOldText(): void {
    const repo = createRepo({ "Name.ts": `import "./a-b.ts";\n`, "a-b.ts": getSourceText() });
    addAllFilesInCommit(repo);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "name.ts"), `import "./aB.ts";\n`);
    assert.deepEqual(readGitOutput(repo, ["show", ":name.ts"]), [`import "./a-b.ts";`]);
}
test("test_the_staged_text_of_a_letter_case_renamed_file_stays_the_old_text", assertStagedTextOfRenamedFileStaysOldText);

function assertSubmoduleRenameIsStagedInSubmodule(): void {
    const inner = createRepo({ "Name.ts": getSourceText() });
    addAllFilesInCommit(inner);
    const repo = createRepo({ "importer.ts": `import "./sub/Name.ts";\n` });
    readGitOutput(repo, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"]);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(`${repo}/sub`, ["ls-files"]), ["name.ts"]);
}
test("test_a_letter_case_rename_in_a_submodule_is_staged_in_the_submodule", assertSubmoduleRenameIsStagedInSubmodule);

function assertPathFromSubmoduleTopGetsNewName(): void {
    const inner = createRepo({ "src/old_name.ts": getSourceText(), "other/holder.ts": `export const path = "src/old_name.ts";\n` });
    addAllFilesInCommit(inner);
    const repo = createRepo({});
    readGitOutput(repo, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"]);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "sub/other/holder.ts"), `export const path = "src/oldName.ts";\n`);
}
test("test_path_written_from_the_submodule_top_gets_the_new_name", assertPathFromSubmoduleTopGetsNewName);

function listGroupLines(stdout: string): string[] {
    const groupLines: string[] = [];
    for (const line of stdout.split("\n")) {
        const isGroupLine = line.startsWith("name group: ");
        if (isGroupLine)
            groupLines.push(line);
    }
    return groupLines;
}

function assertFilesWithTheSameNewNameDoNotStopTheRename(): void {
    // Scenario: a_b.ts and a-b.ts both become aB.ts. The script renames c-d.ts, keeps the two files, and prints the group.
    const repo = createRepo({ "a_b.ts": getSourceText(), "a-b.ts": getSourceText(), "c-d.ts": getSourceText() });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listTypeScriptFileNames(repo).sort(), ["a-b.ts", "a_b.ts", "cD.ts"]);
    const groupLines = listGroupLines(run.stdout);
    assert.equal(groupLines.length, 1);
    const group = JSON.parse(groupLines[0].slice("name group: ".length));
    assert.deepEqual(group.listedPaths.sort(), [`${repo}/a-b.ts`, `${repo}/a_b.ts`]);
    assert.deepEqual(group.newPaths, [`${repo}/aB.ts`]);
}
test("test_files_with_the_same_new_name_do_not_stop_the_rename", assertFilesWithTheSameNewNameDoNotStopTheRename);

function assertScriptThrowsWhenGitRenameFails(): void {
    const repo = createRepo({ "Name.ts": getSourceText() });
    addAllFilesInCommit(repo);
    writeFileSync(`${repo}/.git/index.lock`, "");
    const run = executeReportThenRename(repo);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /git mv .*failed/);
}
test("test_the_script_throws_when_the_git_rename_fails", assertScriptThrowsWhenGitRenameFails);
