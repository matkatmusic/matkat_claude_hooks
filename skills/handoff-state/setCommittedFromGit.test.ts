#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setCommittedFromGit } from "./setCommittedFromGit.ts";
import { createProject, createRepo, executeGit, getSessionId, readState, writeAndCommitFile, writeStateFile } from "./setCommittedFromGitTestHelpers.ts";

test("sets isCommitted to true when git committed the file", () => {
    // the chat wrote false for a file that git committed: the script writes true
    const root = createProject();
    const path = writeStateFile(root, ["a.ts"]);
    setCommittedFromGit(path);
    assert.equal(readState(path).done[0].isCommitted, true);
});

test("sets isCommitted to false when a file is changed", () => {
    // a changed file that is not committed gives false
    const root = createProject();
    writeFileSync(`${root}/a.ts`, "changed\n");
    const path = writeStateFile(root, ["a.ts"]);
    setCommittedFromGit(path);
    assert.equal(readState(path).done[0].isCommitted, false);
});

test("sets isCommitted to false when a file is staged but not committed", () => {
    // a staged file that is not committed gives false
    const root = createProject();
    writeFileSync(`${root}/b.ts`, "staged\n");
    executeGit(root, ["add", "b.ts"]);
    const path = writeStateFile(root, ["a.ts", "b.ts"]);
    setCommittedFromGit(path);
    assert.equal(readState(path).done[0].isCommitted, false);
});

test("sets isCommitted to true for an item with no files", () => {
    // an item with no files gives true
    const root = createProject();
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.equal(readState(path).done[0].isCommitted, true);
});

test("sets isCommitted to false and adds an error for an item with no files key", () => {
    // an item with no files key gets false and an error
    const root = createProject();
    const path = `${root}/.idleState/2026-11-05-1000-abcdef12.json`;
    writeFileSync(path, JSON.stringify({ version: 2, sessionId: getSessionId(), done: [{ item: "the work", isCommitted: true }] }));
    setCommittedFromGit(path);
    const doneItem = readState(path).done[0];
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "no files in state reply from agent");
});

test("adds no error for an item with an empty files list", () => {
    // an item with an empty files list gets no error key
    const root = createProject();
    const path = writeStateFile(root, []);
    setCommittedFromGit(path);
    assert.equal("error" in readState(path).done[0], false);
});

test("checks a nested repo file in its own repo", () => {
    // a file committed in a nested repo, which the outer repo does not track, gives true
    const root = createProject();
    createRepo(`${root}/sub`);
    writeAndCommitFile(`${root}/sub`, "c.ts");
    const path = writeStateFile(root, ["sub/c.ts"]);
    setCommittedFromGit(path);
    assert.equal(readState(path).done[0].isCommitted, true);
});

test("checks a file reached through a symlinked folder", () => {
    // a committed file reached through a symlinked folder outside the repo gives true and does not throw
    const root = createProject();
    mkdirSync(`${root}/sub`);
    writeAndCommitFile(root, "sub/c.ts");
    const linkParent = mkdtempSync(`${tmpdir()}/handoff-state-link-`);
    symlinkSync(`${root}/sub`, `${linkParent}/linked`);
    const path = writeStateFile(root, [`${linkParent}/linked/c.ts`]);
    setCommittedFromGit(path);
    assert.equal(readState(path).done[0].isCommitted, true);
});

test("sets isCommitted to false and adds an error for a file outside a git repository", () => {
    // a file outside any git repository gives false and an error
    const root = createProject();
    const outsideFolder = mkdtempSync(`${tmpdir()}/handoff-state-outside-`);
    const outsideFile = `${outsideFolder}/plan.md`;
    writeFileSync(outsideFile, "plan\n");
    const path = writeStateFile(root, [outsideFile]);
    setCommittedFromGit(path);
    const doneItem = readState(path).done[0];
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "file is outside a git repository");
});

test("keeps the version key", () => {
    // the written file keeps its version key
    const root = createProject();
    const path = writeStateFile(root, ["a.ts"]);
    setCommittedFromGit(path);
    assert.equal(JSON.parse(readFileSync(path, "utf8")).version, 2);
});
