// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { listFileHashes } from "./fileHashes.ts";
import { createRepo } from "./renameDebtTestHelper.ts";
import { listChangedPaths } from "./testGuardChangedFiles.ts";
import { createSubmoduleGuardRepo } from "./testGuardTestHelpers.ts";

test("test_an_edit_of_a_css_file_changes_its_hash", () => {
    const repo = createRepo({ "a.css": "a {}\n", "b.ts": "export {};\n" });
    const oldHashes = listFileHashes(repo);
    writeFileSync(`${repo}/a.css`, "b {}\n");
    assert.deepEqual(listChangedPaths(oldHashes, listFileHashes(repo)), [`${repo}/a.css`]);
});

test("test_an_edit_in_a_submodule_changes_the_hashes", () => {
    const { repo, testPath } = createSubmoduleGuardRepo();
    const oldHashes = listFileHashes(repo);
    writeFileSync(testPath, `test("b", run);\n`);
    assert.deepEqual(listChangedPaths(oldHashes, listFileHashes(repo)), [testPath]);
});

test("test_a_removed_tracked_file_is_a_change", () => {
    const repo = createRepo({ "a.ts": "export {};\n" });
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-qm", "start"], { cwd: repo });
    const oldHashes = listFileHashes(repo);
    rmSync(`${repo}/a.ts`);
    assert.deepEqual(listChangedPaths(oldHashes, listFileHashes(repo)), [`${repo}/a.ts`]);
});

test("test_a_file_that_git_ignores_has_no_hash", () => {
    const repo = createRepo({ ".gitignore": ".claude_hooks/\n", ".claude_hooks/log.json": "{}\n" });
    assert.deepEqual(Object.keys(listFileHashes(repo)), [`${repo}/.gitignore`]);
});
