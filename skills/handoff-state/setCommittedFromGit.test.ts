#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setCommittedFromGit } from "./setCommittedFromGit.ts";
import { createProject, createRepo, executeGit, getSessionId, writeAndCommitFile, writeStateFile } from "./setCommittedFromGitTestHelpers.ts";

function readIsCommitted(path: string): boolean {
    return JSON.parse(readFileSync(path, "utf8")).done[0].isCommitted;
}

function assertCommittedFileGivesTrue() {
    // the chat wrote false for a file that git committed: the script writes true
    const root = createProject();
    const path = writeStateFile(root, ["a.ts"]);
    setCommittedFromGit(path);
    assert.equal(readIsCommitted(path), true);
}

function assertChangedFileGivesFalse() {
    // a changed file that is not committed gives false
    const root = createProject();
    writeFileSync(`${root}/a.ts`, "changed\n");
    const path = writeStateFile(root, ["a.ts"]);
    setCommittedFromGit(path);
    assert.equal(readIsCommitted(path), false);
}

function assertStagedFileGivesFalse() {
    // a staged file that is not committed gives false
    const root = createProject();
    writeFileSync(`${root}/b.ts`, "staged\n");
    executeGit(root, ["add", "b.ts"]);
    const path = writeStateFile(root, ["a.ts", "b.ts"]);
    setCommittedFromGit(path);
    assert.equal(readIsCommitted(path), false);
}

function assertEmptyFilesGiveTrue() {
    // an item with no files gives true
    const root = createProject();
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.equal(readIsCommitted(path), true);
}

function assertMissingFilesKeyGivesFalseWithError() {
    // an item with no files key gets false and an error
    const root = createProject();
    const path = `${root}/.idleState/2026-11-05-1000-abcdef12.json`;
    writeFileSync(path, JSON.stringify({ version: 2, sessionId: getSessionId(), done: [{ item: "the work", isCommitted: true }] }));
    setCommittedFromGit(path);
    const doneItem = JSON.parse(readFileSync(path, "utf8")).done[0];
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "no files in state reply from agent");
}

function assertEmptyFilesGiveNoError() {
    // an item with an empty files list gets no error key
    const root = createProject();
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.equal("error" in JSON.parse(readFileSync(path, "utf8")).done[0], false);
}

function assertNestedRepoFileIsCheckedInItsOwnRepo() {
    // a file committed in a nested repo, which the outer repo does not track, gives true
    const root = createProject();
    createRepo(`${root}/sub`);
    writeAndCommitFile(`${root}/sub`, "c.ts");
    const path = writeStateFile(root, ["sub/c.ts"]);
    setCommittedFromGit(path);
    assert.equal(readIsCommitted(path), true);
}

function assertFileThroughSymlinkedFolderIsChecked() {
    // a committed file reached through a symlinked folder outside the repo gives true and does not throw
    const root = createProject();
    mkdirSync(`${root}/sub`);
    writeAndCommitFile(root, "sub/c.ts");
    const linkParent = mkdtempSync(`${tmpdir()}/handoff-state-link-`);
    symlinkSync(`${root}/sub`, `${linkParent}/linked`);
    const path = writeStateFile(root, [`${linkParent}/linked/c.ts`]);
    setCommittedFromGit(path);
    assert.equal(readIsCommitted(path), true);
}

function assertOutsideRepoFileGivesFalseWithError() {
    // a file outside any git repository gives false and an error
    const root = createProject();
    const outsideFolder = mkdtempSync(`${tmpdir()}/handoff-state-outside-`);
    const outsideFile = `${outsideFolder}/plan.md`;
    writeFileSync(outsideFile, "plan\n");
    const path = writeStateFile(root, [outsideFile]);
    setCommittedFromGit(path);
    const doneItem = JSON.parse(readFileSync(path, "utf8")).done[0];
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "file is outside a git repository");
}

function assertVersionIsKept() {
    // the written file keeps its version key
    const root = createProject();
    const path = writeStateFile(root, ["a.ts"]);
    setCommittedFromGit(path);
    assert.equal(JSON.parse(readFileSync(path, "utf8")).version, 2);
}

function main(): void {
    test("sets isCommitted to true when git committed the file", assertCommittedFileGivesTrue);
    test("sets isCommitted to false when a file is changed", assertChangedFileGivesFalse);
    test("sets isCommitted to false when a file is staged but not committed", assertStagedFileGivesFalse);
    test("sets isCommitted to true for an item with no files", assertEmptyFilesGiveTrue);
    test("sets isCommitted to false and adds an error for an item with no files key", assertMissingFilesKeyGivesFalseWithError);
    test("adds no error for an item with an empty files list", assertEmptyFilesGiveNoError);
    test("checks a nested repo file in its own repo", assertNestedRepoFileIsCheckedInItsOwnRepo);
    test("checks a file reached through a symlinked folder", assertFileThroughSymlinkedFolderIsChecked);
    test("sets isCommitted to false and adds an error for a file outside a git repository", assertOutsideRepoFileGivesFalseWithError);
    test("keeps the version key", assertVersionIsKept);
}

if (import.meta.main) {
    main();
}
