#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectLists } from "./collect.ts";
import { buildState, buildVersion2State, createRootWithOutOfOrderStateFiles } from "./collectTestHelpers.ts";

test("a version 1 file and a version 2 file both load", () => {
    // a version 1 file and a version 2 file both load
    const root = mkdtempSync(`${tmpdir()}/catch-up-`);
    mkdirSync(`${root}/.idleState`);
    writeFileSync(`${root}/.idleState/2026-10-15-0900-aaaaaaaa.json`, buildState("old", "session-old"));
    writeFileSync(`${root}/.idleState/2026-10-15-1000-bbbbbbbb.json`, buildVersion2State("new", 2));
    const result = collectLists(root);
    assert.deepEqual(result.not_done, [
        { text: "not done old", file: "2026-10-15-0900-aaaaaaaa", sessionId: "session-old" },
        { text: "not done new", file: "2026-10-15-1000-bbbbbbbb", sessionId: "session-new" },
    ]);
    assert.equal(result.actions[1].text, "action new");
    assert.equal(result.questions[1].text, "question new");
    assert.equal(result.rules[1].text, "rule new");
    assert.equal(result.mistakes[1].text, "mistake new");
});

test("a file with an unknown version throws", () => {
    // a file with version 3 throws
    const root = mkdtempSync(`${tmpdir()}/catch-up-`);
    mkdirSync(`${root}/.idleState`);
    writeFileSync(`${root}/.idleState/2026-10-15-1000-bbbbbbbb.json`, buildVersion2State("new", 3));
    function collectListsFromRoot() {
        collectLists(root);
    }
    assert.throws(collectListsFromRoot, /version/);
});

test("reads .json files in filename order and skips other files", () => {
    const result = collectLists(createRootWithOutOfOrderStateFiles());
    assert.deepEqual(result.not_done, [
        { text: "not done old", file: "2026-10-15-0900-aaaaaaaa", sessionId: "session-old" },
        { text: "not done new", file: "2026-10-15-1000-bbbbbbbb", sessionId: "session-new" },
    ]);
    assert.equal(result.mistakes[1].sessionId, "session-new");
    assert.equal(result.actions[1].text, "action new");
    assert.equal(result.questions[0].file, "2026-10-15-0900-aaaaaaaa");
    assert.equal(result.rules[0].text, "rule old");
    assert.equal(result.mistakes[1].text, "mistake new");
    assert.deepEqual(result.files, ["2026-10-15-0900-aaaaaaaa", "2026-10-15-1000-bbbbbbbb"]);
});

test("keeps one item per text with the newest file", () => {
    const root = mkdtempSync(`${tmpdir()}/catch-up-`);
    mkdirSync(`${root}/.idleState`);
    writeFileSync(`${root}/.idleState/2026-10-15-0900-aaaaaaaa.json`, buildState("same", "session-a"));
    writeFileSync(`${root}/.idleState/2026-10-15-1000-bbbbbbbb.json`, buildState("same", "session-b"));
    const result = collectLists(root);
    assert.deepEqual(result.not_done, [{ text: "not done same", file: "2026-10-15-1000-bbbbbbbb", sessionId: "session-b" }]);
    assert.equal(result.actions.length, 1);
    assert.equal(result.questions.length, 1);
    assert.equal(result.rules.length, 1);
    assert.equal(result.mistakes[0].file, "2026-10-15-1000-bbbbbbbb");
});

test("an old state file with no sessionId still loads", () => {
    const root = mkdtempSync(`${tmpdir()}/catch-up-`);
    mkdirSync(`${root}/.idleState`);
    writeFileSync(`${root}/.idleState/2026-10-15-0900-aaaaaaaa.json`, buildState("old"));
    const result = collectLists(root);
    assert.equal(result.not_done[0].text, "not done old");
    assert.equal(result.not_done[0].sessionId, undefined);
    assert.equal("sessionId" in JSON.parse(JSON.stringify(result.not_done[0])), false);
});
