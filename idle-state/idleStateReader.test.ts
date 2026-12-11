#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildStateContext, findIdleStateFolder } from "./idleStateReader.ts";
import { createFolderWithRecentAndOldFiles, createPromptProject, executeReader, getWindowMs, readSavedFiles } from "./idleStateReaderTestHelpers.ts";

test("a subfolder of the repo finds the .idleState folder at the repo root", () => {
    const repo = mkdtempSync(`${tmpdir()}/idle-state-repo-`);
    mkdirSync(`${repo}/.git`);
    mkdirSync(`${repo}/.idleState`);
    mkdirSync(`${repo}/src/deep`, { recursive: true });
    assert.equal(findIdleStateFolder(`${repo}/src/deep`), `${repo}/.idleState`);
});

test("the search stops at the repo root and ignores folders above it", () => {
    const outer = mkdtempSync(`${tmpdir()}/idle-state-outer-`);
    mkdirSync(`${outer}/.idleState`);
    mkdirSync(`${outer}/repo/.git`, { recursive: true });
    mkdirSync(`${outer}/repo/src`);
    assert.equal(findIdleStateFolder(`${outer}/repo/src`), `${outer}/repo/src/.idleState`);
});

test("lists only state files from the last 24 hours, without their contents", () => {
    const nowMs = Date.now();
    const { folder, recent, old } = createFolderWithRecentAndOldFiles(nowMs);
    const result = buildStateContext(folder, nowMs, getWindowMs());
    assert.ok(result.includes(recent));
    assert.ok(!result.includes("recent-secret-text"));
    assert.ok(!result.includes(old));
    assert.ok(!result.includes("old-secret-text"));
    assert.ok(!result.includes("ignored-secret-text"));
});

test("skips a recent merged file and keeps a recent normal file", () => {
    const folder = mkdtempSync(`${tmpdir()}/idle-state-`);
    const merged = `${folder}/2026-10-19-2200-merged.json`;
    const normal = `${folder}/2026-10-19-2200.json`;
    writeFileSync(merged, "{}");
    writeFileSync(normal, "{}");
    const result = buildStateContext(folder, Date.now(), getWindowMs());
    assert.ok(!result.includes(merged));
    assert.ok(result.includes(normal));
});

test("missing folder gives empty text", () => {
    assert.equal(buildStateContext("/tmp/idle-state-missing-folder", Date.now(), getWindowMs()), "");
});

test("the first plain prompt prints the state file and saves its path", () => {
    const project = createPromptProject();
    const output = executeReader(project, "hello there");
    assert.ok(output.includes(project.stateFilePath));
    assert.deepEqual(readSavedFiles(project), [project.stateFilePath]);
});

test("a catch-up prompt prints nothing and saves an empty list", () => {
    const project = createPromptProject();
    assert.equal(executeReader(project, "/catch-up"), "");
    assert.deepEqual(readSavedFiles(project), []);
});

test("the plugin-named catch-up prompt with arguments prints nothing and saves an empty list", () => {
    const project = createPromptProject();
    assert.equal(executeReader(project, "/matkat-hooks:catch-up now"), "");
    assert.deepEqual(readSavedFiles(project), []);
});

test("the second prompt prints nothing and keeps the saved paths", () => {
    const project = createPromptProject();
    executeReader(project, "hello there");
    assert.equal(executeReader(project, "and another thing"), "");
    assert.deepEqual(readSavedFiles(project), [project.stateFilePath]);
});
