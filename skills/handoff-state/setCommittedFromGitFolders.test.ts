#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { createCommittedRepo, readDoneItemForFiles } from "./setCommittedFromGitFoldersTestHelpers.ts";

test("sets isCommitted to true for a clean repository root folder", () => {
    // a clean repository named by its root folder gives true and no error
    const repo = createCommittedRepo();
    const doneItem = readDoneItemForFiles([repo]);
    assert.equal(doneItem.isCommitted, true);
    assert.equal(doneItem.error, undefined);
});

test("sets isCommitted to true for a repository root folder that ends in a slash", () => {
    // the same repository root with "/" at the end gives true
    const repo = createCommittedRepo();
    assert.equal(readDoneItemForFiles([`${repo}/`]).isCommitted, true);
});

test("sets isCommitted to true for a clean subfolder that ends in a slash", () => {
    // a clean subfolder with "/" at the end gives true
    const repo = createCommittedRepo();
    assert.equal(readDoneItemForFiles([`${repo}/sub/`]).isCommitted, true);
});

test("sets isCommitted to false for a repository root folder with a change", () => {
    // a repository root with a changed file gives false
    const repo = createCommittedRepo();
    writeFileSync(`${repo}/sub/d.ts`, "changed\n");
    assert.equal(readDoneItemForFiles([repo]).isCommitted, false);
});

test("sets isCommitted to false and adds an error for the .git folder", () => {
    // the ".git" folder is outside the work files: false and an error
    const repo = createCommittedRepo();
    const doneItem = readDoneItemForFiles([`${repo}/.git`]);
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "file is outside a git repository");
});

test("sets isCommitted to false and adds an error for a file inside the .git folder", () => {
    // a file inside ".git" gives false and an error, and does not throw
    const repo = createCommittedRepo();
    const doneItem = readDoneItemForFiles([`${repo}/.git/config`]);
    assert.equal(doneItem.isCommitted, false);
    assert.equal(doneItem.error, "file is outside a git repository");
});
