import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listUncommittedChanges } from "./listUncommittedChanges.ts";

test("test_clean_repository_gives_empty_list", () => {
    // Make a repository with one commit.
    const repoFolder = mkdtempSync(join(tmpdir(), "uncommitted-repo-"));
    execSync("git init -q && echo first > tracked.txt && git add tracked.txt && git -c user.email=test@test.com -c user.name=test -c commit.gpgsign=false commit -q -m first", { cwd: repoFolder });
    // A clean repository has no lines.
    assert.deepEqual(listUncommittedChanges(repoFolder), []);
});

test("test_untracked_file_gives_one_line", () => {
    // Make a repository with one commit.
    const repoFolder = mkdtempSync(join(tmpdir(), "uncommitted-repo-"));
    execSync("git init -q && echo first > tracked.txt && git add tracked.txt && git -c user.email=test@test.com -c user.name=test -c commit.gpgsign=false commit -q -m first", { cwd: repoFolder });
    // Add a file that git does not track.
    writeFileSync(join(repoFolder, "untracked.txt"), "new\n");
    // One line names the file.
    const changeLines = listUncommittedChanges(repoFolder);
    assert.equal(changeLines.length, 1);
    assert.ok(changeLines[0].endsWith("untracked.txt"));
});

test("test_changed_tracked_file_gives_one_line", () => {
    // Make a repository with one commit.
    const repoFolder = mkdtempSync(join(tmpdir(), "uncommitted-repo-"));
    execSync("git init -q && echo first > tracked.txt && git add tracked.txt && git -c user.email=test@test.com -c user.name=test -c commit.gpgsign=false commit -q -m first", { cwd: repoFolder });
    // Change the tracked file.
    writeFileSync(join(repoFolder, "tracked.txt"), "second\n");
    // One line names the file.
    const changeLines = listUncommittedChanges(repoFolder);
    assert.equal(changeLines.length, 1);
    assert.ok(changeLines[0].endsWith("tracked.txt"));
});
