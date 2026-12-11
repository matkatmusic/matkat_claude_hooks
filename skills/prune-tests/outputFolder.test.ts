import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { createOutputFolder } from "./outputFolder.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";

test("test_createOutputFolder_makes_the_verdicts_folder_of_the_stamp", () => {
    // Step: the call returns the stamp folder inside the project, and its verdicts folder exists.
    const repoRoot = createRepo({});
    const outputFolder = createOutputFolder(repoRoot, "stamp1");
    assert.equal(outputFolder, `${repoRoot}/.claude_hooks/prune-tests/stamp1`);
    assert.equal(existsSync(`${outputFolder}/verdicts`), true);
});

test("test_createOutputFolder_makes_a_missing_gitignore_with_the_line", () => {
    // Step: a repo with no .gitignore gets one that holds only the ignore line.
    const repoRoot = createRepo({});
    createOutputFolder(repoRoot, "stamp1");
    assert.equal(readFileSync(`${repoRoot}/.gitignore`, "utf8"), ".claude_hooks/prune-tests/\n");
});

test("test_createOutputFolder_adds_the_line_after_a_last_line_with_no_line_break", () => {
    // Step: the old last line stays whole, and the ignore line starts on its own line.
    const repoRoot = createRepo({ ".gitignore": "node_modules" });
    createOutputFolder(repoRoot, "stamp1");
    assert.equal(readFileSync(`${repoRoot}/.gitignore`, "utf8"), "node_modules\n.claude_hooks/prune-tests/\n");
});

test("test_createOutputFolder_does_not_add_the_line_two_times", () => {
    // Step: a second run sees that git ignores the folder.
    const repoRoot = createRepo({});
    createOutputFolder(repoRoot, "stamp1");
    createOutputFolder(repoRoot, "stamp2");
    assert.equal(readFileSync(`${repoRoot}/.gitignore`, "utf8"), ".claude_hooks/prune-tests/\n");
});

test("test_createOutputFolder_adds_no_line_when_a_parent_pattern_ignores_the_folder", () => {
    // Step: .claude_hooks/ already covers the folder, so the file does not change.
    const repoRoot = createRepo({ ".gitignore": ".claude_hooks/\n" });
    createOutputFolder(repoRoot, "stamp1");
    assert.equal(readFileSync(`${repoRoot}/.gitignore`, "utf8"), ".claude_hooks/\n");
});
