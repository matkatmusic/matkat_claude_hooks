#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { removeKnownTraps } from "./removeKnownTraps.ts";
import { buildFakeClient, buildItems, type FakeRequest } from "./typesafeFiltersTestHelpers.ts";

function collectTexts(items: { text: string }[]): string[] {
    const texts: string[] = [];
    for (const item of items)
        texts.push(item.text);
    return texts;
}

function getNoDecision() {
    return { choice: "no", probability: 0.9 };
}

function getMemoryNoneDecision(name: string) {
    const isMemoryQuestion = name.includes("_memory_from_");
    if (isMemoryQuestion)
        return { choice: "none", probability: 0.9 };
    return getNoDecision();
}

function getThresholdDecision(name: string) {
    if (name === "rules_0_memory_from_0")
        return { choice: "known.md", probability: 0.9 };
    if (name === "rules_1_memory_from_0")
        return { choice: "known.md", probability: 0.3 };
    if (name === "mistakes_0_global")
        return { choice: "yes", probability: 0.8 };
    if (name === "mistakes_1_project")
        return { choice: "yes", probability: 0.7 };
    return getMemoryNoneDecision(name);
}

function getSplitDecision(name: string) {
    const isKnownMemoryQuestion = name.endsWith("_memory_from_254");
    if (isKnownMemoryQuestion)
        return { choice: "known.md", probability: 0.9 };
    return getMemoryNoneDecision(name);
}

function buildTrapFolders(withMemory: boolean, withProjectClaudeMd: boolean) {
    const base = mkdtempSync(`${tmpdir()}/catch-up-traps-`);
    const memoryFolder = `${base}/memory`;
    if (withMemory) {
        mkdirSync(memoryFolder);
        writeFileSync(`${memoryFolder}/MEMORY.md`, "index");
        writeFileSync(`${memoryFolder}/known.md`, "---\nname: known\ndescription: known memory summary\nmetadata:\n  type: feedback\n---\nlong body text that must not be sent\n");
    }
    writeFileSync(`${base}/global.md`, "global text");
    if (withProjectClaudeMd)
        writeFileSync(`${base}/project.md`, "project text");
    return { memoryFolder, globalPath: `${base}/global.md`, projectPath: `${base}/project.md` };
}

async function assertTrapsDropOnMemoryOrClaudeMdAboveThreshold() {
    const folders = buildTrapFolders(true, true);
    const { client, requests } = buildFakeClient(getThresholdDecision);
    const result = await removeKnownTraps(client, buildItems("r0", "r1"), buildItems("m0", "m1", "m2"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.deepEqual(collectTexts(result.rules), ["r1"]);
    assert.deepEqual(collectTexts(result.mistakes), ["m2"]);
    assert.deepEqual(Object.keys(requests[0].questions.rules_0_memory_from_0.criteria), ["known.md", "none"]);
    assert.equal(requests[0].state.globalClaudeMd, "global text");
    assert.equal(requests[0].state.projectClaudeMd, "project text");
}

async function assertTrapsSendMemoryDescriptionNotBody() {
    const folders = buildTrapFolders(true, true);
    const { client, requests } = buildFakeClient(getNoDecision);
    await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.equal(requests[0].questions.rules_0_memory_from_0.criteria["known.md"], "known memory summary");
}

async function assertTrapsThrowWhenMemoryFileHasNoDescription() {
    const folders = buildTrapFolders(true, true);
    writeFileSync(`${folders.memoryFolder}/broken.md`, "no frontmatter here");
    const { client } = buildFakeClient(getNoDecision);
    await assert.rejects(removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []), /broken\.md/);
}

async function assertTrapsSkipSubfoldersInMemoryFolder() {
    const folders = buildTrapFolders(true, true);
    mkdirSync(`${folders.memoryFolder}/archive`);
    writeFileSync(`${folders.memoryFolder}/archive/old.md`, "no frontmatter here");
    const { client, requests } = buildFakeClient(getNoDecision);
    await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.deepEqual(Object.keys(requests[0].questions.rules_0_memory_from_0.criteria), ["known.md", "none"]);
}

async function assertTrapsSkipMemoryQuestionsWhenFolderMissing() {
    const folders = buildTrapFolders(false, true);
    const { client, requests } = buildFakeClient(getNoDecision);
    const result = await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.equal(result.rules.length, 1);
    assert.deepEqual([...Object.keys(requests[0].questions), ...Object.keys(requests[1].questions)], ["rules_0_global", "rules_0_project", "mistakes_0_global", "mistakes_0_project"]);
}

async function assertTrapsSkipProjectQuestionsWhenClaudeMdMissing() {
    const folders = buildTrapFolders(true, false);
    const { client, requests } = buildFakeClient(getMemoryNoneDecision);
    const result = await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assert.equal(result.mistakes.length, 1);
    assert.deepEqual([...Object.keys(requests[0].questions), ...Object.keys(requests[1].questions)], ["rules_0_memory_from_0", "rules_0_global", "mistakes_0_memory_from_0", "mistakes_0_global"]);
    assert.equal("projectClaudeMd" in requests[0].state, false);
}

function writeExtraMemoryFiles(memoryFolder: string): void {
    for (let number = 0; number < 256; number++)
        writeFileSync(`${memoryFolder}/extra-${String(number).padStart(3, "0")}.md`, `description: extra memory ${number}\n`);
}

function assertEveryMemoryQuestionHasAtMost255Criteria(requests: FakeRequest[]): void {
    for (const request of requests) {
        for (const name of Object.keys(request.questions)) {
            const isMemoryQuestion = name.includes("_memory");
            const criteriaCount = Object.keys(request.questions[name].criteria).length;
            if (isMemoryQuestion)
                assert.ok(criteriaCount <= 255, `${name} has ${criteriaCount} criteria`);
        }
    }
}

async function assertTrapsSplitMemoryQuestionsIntoGroupsOfAtMost255Criteria() {
    const folders = buildTrapFolders(true, true);
    writeExtraMemoryFiles(folders.memoryFolder);
    const { client, requests } = buildFakeClient(getSplitDecision);
    const result = await removeKnownTraps(client, buildItems("r0"), buildItems("m0"), folders.memoryFolder, folders.globalPath, folders.projectPath, []);
    assertEveryMemoryQuestionHasAtMost255Criteria(requests);
    assert.deepEqual(result.rules, []);
    assert.deepEqual(result.mistakes, []);
}

function main(): void {
    test("known traps split memory questions into groups of at most 255 criteria", assertTrapsSplitMemoryQuestionsIntoGroupsOfAtMost255Criteria);
    test("known traps drop on memory or CLAUDE.md above the threshold", assertTrapsDropOnMemoryOrClaudeMdAboveThreshold);
    test("known traps send the memory description, not the body", assertTrapsSendMemoryDescriptionNotBody);
    test("known traps throw when a memory file has no description", assertTrapsThrowWhenMemoryFileHasNoDescription);
    test("known traps skip subfolders in the memory folder", assertTrapsSkipSubfoldersInMemoryFolder);
    test("known traps skip memory questions when the folder is missing", assertTrapsSkipMemoryQuestionsWhenFolderMissing);
    test("known traps skip project questions when CLAUDE.md is missing", assertTrapsSkipProjectQuestionsWhenClaudeMdMissing);
}

if (import.meta.main) {
    main();
}
