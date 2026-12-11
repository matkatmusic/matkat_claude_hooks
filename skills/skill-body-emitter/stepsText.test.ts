// The steps of the instructions file, with real values.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBody, getComputingSkill, createRepo, createSkill, executeShell, getBackupPath, getNewBodyPath, readPrintedCommand } from "./skillBodyEmitterTestSupport.ts";

// Retired 2026-12-07: step 2 fills real values, so it is no longer a copy of conversion-steps.md.

function collectPrintedPaths(body: string): string[] {
    const paths: string[] = [];
    for (const match of body.matchAll(/`(\/[^`\n]+)`/g))
        paths.push(match[1]!);
    return paths;
}

function assertEveryOldPathExists(paths: string[], newFiles: string[]): void {
    for (const path of paths) {
        const isNewFile = newFiles.includes(path);
        if (!isNewFile)
            assert.ok(existsSync(path), path);
    }
}

function assertEveryPrintedPathOfAnExistingFileExists(): void {
    // build the body for a skill
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    const body = buildBody(skillFolder, repo);
    // collect each full path between backticks
    const paths = collectPrintedPaths(body);
    // the example file, the target files and the backup are named
    assert.ok(paths.includes(join(import.meta.dirname, "example", "SKILL-old.md")), body);
    assert.ok(paths.includes(join(skillFolder, "SKILL.md")), body);
    assert.ok(paths.includes(join(skillFolder, "skillBodyEmitter.ts")), body);
    assert.ok(paths.includes(getBackupPath(repo)), body);
    // the conversion has not written these files yet
    const newFiles = [join(skillFolder, "skillBodyEmitter.ts"), join(skillFolder, "skillBodyEmitter.test.ts"), getNewBodyPath(repo)];
    assertEveryOldPathExists(paths, newFiles);
}

function assertPrintedCopyCommandPutsTheSkillFileBack(): void {
    // the folder name has a quote, a dollar sign and backticks
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill(), "it's $HOME `x`");
    const body = buildBody(skillFolder, repo);
    // SKILL.md breaks, then run the printed copy command
    writeFileSync(join(skillFolder, "SKILL.md"), "broken\n");
    const copyCommand = body.slice(body.indexOf("cp '")).split("\n")[0]!;
    executeShell(copyCommand.slice(0, copyCommand.lastIndexOf("'") + 1));
    // the old text is back
    assert.equal(readFileSync(join(skillFolder, "SKILL.md"), "utf8"), getComputingSkill());
}

function assertInstructionsFileRemovesNothing(): void {
    // the notes of the program own the cleanup, so the backup stays until the work is checked
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    assert.ok(!body.includes("rm '"), body);
    assert.ok(!body.includes("rm -f '"), body);
}

function assertPrintedSearchCommandFindsAFileThatNamesTheSkill(): void {
    // a test file names the skill
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    writeFileSync(join(repo, "reader.test.ts"), "read('skills/demo skill/SKILL.md');\n");
    const body = buildBody(skillFolder, repo);
    // the printed search command lists that file
    assert.ok(executeShell(readPrintedCommand(body, "rg -n ")).includes("reader.test.ts"));
}

// function assertBodyHoldsNoRelativeExamplePathAndNoTildeFence(): void {
//     // build a full body
//     const repo = createRepo();
//     const body = buildBody(createSkill(repo, getComputingSkill()), repo);
//     // none of the old forms is left
//     for (const text of ["./example", "../handoff-state", "~~~", "SKILLNAMEEOF"])
//         assert.ok(!body.includes(text), text);
// }

function assertTheStepsNameTheFullPathOfTheNewTestFile(): void {
    // build a full body
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    // the test file is named with its full path
    assert.ok(buildBody(skillFolder, repo).includes(`\`${join(skillFolder, "skillBodyEmitter.test.ts")}\``));
}

function assertPrintedDiffCommandShowsTheChangeFromTheOldSkillToTheNewBody(): void {
    // the folder name has a quote and a dollar sign
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill(), "it's $HOME");
    const body = buildBody(skillFolder, repo);
    // save a new body where the steps say
    writeFileSync(getNewBodyPath(repo, "it's $HOME"), "The date is today.\n");
    // run the printed command: git diff exits with 1 when the files differ
    const result = spawnSync("bash", ["-c", readPrintedCommand(body, "git diff --no-index ")], { encoding: "utf8" });
    assert.equal(result.status, 1, result.stderr);
    assert.ok(result.stdout.includes("+The date is today."), result.stdout);
}

test("test_every_printed_path_of_an_existing_file_exists", { timeout: 30000 }, assertEveryPrintedPathOfAnExistingFileExists);
test("test_printed_copy_command_puts_the_skill_file_back", { timeout: 30000 }, assertPrintedCopyCommandPutsTheSkillFileBack);
test("test_instructions_file_removes_nothing", { timeout: 30000 }, assertInstructionsFileRemovesNothing);
test("test_printed_search_command_finds_a_file_that_names_the_skill", { timeout: 30000 }, assertPrintedSearchCommandFindsAFileThatNamesTheSkill);
// test("test_body_holds_no_relative_example_path_and_no_tilde_fence", { timeout: 30000 }, assertBodyHoldsNoRelativeExamplePathAndNoTildeFence);
test("test_the_steps_name_the_full_path_of_the_new_test_file", { timeout: 30000 }, assertTheStepsNameTheFullPathOfTheNewTestFile);
test("test_printed_diff_command_shows_the_change_from_the_old_skill_to_the_new_body", { timeout: 30000 }, assertPrintedDiffCommandShowsTheChangeFromTheOldSkillToTheNewBody);
