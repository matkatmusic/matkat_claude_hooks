import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { addGitignoreLine } from "./fixWorkflowFolder.ts";

function getIgnoreLine(): string {
    return ".claude_hooks/clear-debt-ratchet/";
}

// A new git repo outside dotfiles.
function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix workflow folder-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    return repo;
}

function assertAFolderThatAParentRuleIgnoresAddsNoGitignoreLine(): void {
    const repo = createRepo();
    writeFileSync(`${repo}/.gitignore`, ".claude_hooks/\n");
    addGitignoreLine(repo);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), ".claude_hooks/\n");
}

function assertATrackedFileInTheIgnoredFolderAddsNoSecondGitignoreLine(): void {
    const ignoreLine = getIgnoreLine();
    const repo = createRepo();
    writeFileSync(`${repo}/.gitignore`, `${ignoreLine}\n`);
    mkdirSync(`${repo}/${ignoreLine}`, { recursive: true });
    writeFileSync(`${repo}/${ignoreLine}kept.txt`, "x\n");
    spawnSync("git", ["add", "-f", `${ignoreLine}kept.txt`], { cwd: repo });
    addGitignoreLine(repo);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), `${ignoreLine}\n`);
}

function assertAFolderOutsideGitThrowsAndGetsNoGitignore(): void {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/write fix no repo-`));
    function addGitignoreLineToFolder(): void {
        addGitignoreLine(folder);
    }
    assert.throws(addGitignoreLineToFolder, /check-ignore/);
    assert.equal(existsSync(`${folder}/.gitignore`), false);
}

test("test_a_folder_that_a_parent_rule_ignores_adds_no_gitignore_line", assertAFolderThatAParentRuleIgnoresAddsNoGitignoreLine);

test("test_a_tracked_file_in_the_ignored_folder_adds_no_second_gitignore_line", assertATrackedFileInTheIgnoredFolderAddsNoSecondGitignoreLine);

test("test_a_folder_outside_git_throws_and_gets_no_gitignore", assertAFolderOutsideGitThrowsAndGetsNoGitignore);
