#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { removeKnownTraps } from "./removeKnownTraps.ts";
import { buildFakeClient, buildItems } from "./typesafeFiltersTestHelpers.ts";
import { assertEveryMemoryQuestionHasAtMost255Criteria, buildTrapFolders, collectTexts, getMemoryNoneDecision, getNoDecision, getSplitDecision, getThresholdDecision, writeExtraMemoryFiles } from "./removeKnownTrapsTestHelpers.ts";

test("known traps split memory questions into groups of at most 255 criteria", async () => {
    const folders = buildTrapFolders(true, true);
    writeExtraMemoryFiles(folders.memoryFolder);
    const { client, requests } = buildFakeClient(getSplitDecision);
    const result = await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assertEveryMemoryQuestionHasAtMost255Criteria(requests);
    assert.deepEqual(result.rules, []);
    assert.deepEqual(result.mistakes, []);
});

test("known traps drop on memory or CLAUDE.md above the threshold", async () => {
    const folders = buildTrapFolders(true, true);
    const { client, requests } = buildFakeClient(getThresholdDecision);
    const result = await removeKnownTraps(client, buildItems("r0", "r1"), buildItems("m0", "m1", "m2"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.deepEqual(collectTexts(result.rules), ["r1"]);
    assert.deepEqual(collectTexts(result.mistakes), ["m2"]);
    assert.deepEqual(Object.keys(requests[0].questions.rules_0_memory_from_0.criteria), ["known.md", "none"]);
    assert.equal(requests[0].state.globalClaudeMd, "global text");
    assert.equal(requests[0].state.projectClaudeMd, "project text");
});

test("known traps send the memory description, not the body", async () => {
    const folders = buildTrapFolders(true, true);
    const { client, requests } = buildFakeClient(getNoDecision);
    await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.equal(requests[0].questions.rules_0_memory_from_0.criteria["known.md"], "known memory summary");
});

test("known traps throw when a memory file has no description", async () => {
    const folders = buildTrapFolders(true, true);
    writeFileSync(`${folders.memoryFolder}/broken.md`, "no frontmatter here");
    const { client } = buildFakeClient(getNoDecision);
    await assert.rejects(removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []), /broken\.md/);
});

test("known traps skip subfolders in the memory folder", async () => {
    const folders = buildTrapFolders(true, true);
    mkdirSync(`${folders.memoryFolder}/archive`);
    writeFileSync(`${folders.memoryFolder}/archive/old.md`, "no frontmatter here");
    const { client, requests } = buildFakeClient(getNoDecision);
    await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.deepEqual(Object.keys(requests[0].questions.rules_0_memory_from_0.criteria), ["known.md", "none"]);
});

test("known traps skip memory questions when the folder is missing", async () => {
    const folders = buildTrapFolders(false, true);
    const { client, requests } = buildFakeClient(getNoDecision);
    const result = await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.equal(result.rules.length, 1);
    assert.deepEqual([...Object.keys(requests[0].questions), ...Object.keys(requests[1].questions)], ["rules_0_global", "rules_0_project", "mistakes_0_global", "mistakes_0_project"]);
});

test("known traps skip project questions when CLAUDE.md is missing", async () => {
    const folders = buildTrapFolders(true, false);
    const { client, requests } = buildFakeClient(getMemoryNoneDecision);
    const result = await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.equal(result.mistakes.length, 1);
    assert.deepEqual([...Object.keys(requests[0].questions), ...Object.keys(requests[1].questions)], ["rules_0_memory_from_0", "rules_0_global", "mistakes_0_memory_from_0", "mistakes_0_global"]);
    assert.equal("projectClaudeMd" in requests[0].state, false);
});
