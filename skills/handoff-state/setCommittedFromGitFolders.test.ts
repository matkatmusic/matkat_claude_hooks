#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setCommittedFromGit } from "./setCommittedFromGit.ts";
import { createProject, createRepo, readState, writeAndCommitFile, writeStateFile, type DoneItem } from "./setCommittedFromGitTestHelpers.ts";

function createCommittedRepo(): string {
    const repo = mkdtempSync(`${tmpdir()}/handoff-state-repo-`);
    createRepo(repo);
    mkdirSync(`${repo}/sub`);
    writeAndCommitFile(repo, "sub/d.ts");
    return repo;
}

function readDoneItemForFiles(files: string[]): DoneItem {
    const root = createProject();
    const path = writeStateFile(root, files);
    setCommittedFromGit(path);
    return readState(path).done[0];
}

function assertRepoRootFolderIsTrue(): void {
    // a clean repository named by its root folder gives true and no error
    const repo = createCommittedRepo();
    const doneItem = readDoneItemForFiles([repo]);
    assert.equal(doneItem.isCommitted, true);
    assert.equal(doneItem.error, undefined);
}

function assertRepoRootFolderWithSlashIsTrue(): void {
    // the same repository root with "/" at the end gives true
    const repo = createCommittedRepo();
    assert.equal(readDoneItemForFiles([`${repo}/`]).isCommitted, true);
}

function assertSubfolderWithSlashIsTrue(): void {
    // a clean subfolder with "/" at the end gives true
    const repo = createCommittedRepo();
    assert.equal(readDoneItemForFiles([`${repo}/sub/`]).isCommitted, true);
}

function assertChangedRepoRootFolderIsFalse(): void {
    // a repository root with a changed file gives false
    const repo = createCommittedRepo();
    writeFileSync(`${repo}/sub/d.ts`, "changed\n");
    assert.equal(readDoneItemForFiles([repo]).isCommitted, false);
}

function assertGitFolderIsFalseWithError(): void {
    // the ".git" folder is outside the work files: false and an error
    const repo = createCommittedRepo();
    const doneItem = readDoneItemForFiles([`${repo}/.git`]);
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "file is outside a git repository");
}

function assertGitFolderFileIsFalseWithError(): void {
    // a file inside ".git" gives false and an error, and does not throw
    const repo = createCommittedRepo();
    const doneItem = readDoneItemForFiles([`${repo}/.git/config`]);
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "file is outside a git repository");
}

function main(): void {
    test("sets isCommitted to true for a clean repository root folder", assertRepoRootFolderIsTrue);
    test("sets isCommitted to true for a repository root folder that ends in a slash", assertRepoRootFolderWithSlashIsTrue);
    test("sets isCommitted to true for a clean subfolder that ends in a slash", assertSubfolderWithSlashIsTrue);
    test("sets isCommitted to false for a repository root folder with a change", assertChangedRepoRootFolderIsFalse);
    test("sets isCommitted to false and adds an error for the .git folder", assertGitFolderIsFalseWithError);
    test("sets isCommitted to false and adds an error for a file inside the .git folder", assertGitFolderFileIsFalseWithError);
}

if (import.meta.main) {
    main();
}
