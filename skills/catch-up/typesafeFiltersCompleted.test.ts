#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { removeCompletedItems } from "./typesafeFiltersCompleted.ts";
import { buildFakeClient, buildItems, type FakeRequest } from "./typesafeFiltersTestHelpers.ts";
import type { TypeSafeClient } from "@typesafe-ai/sdk";

function createTasksFolderWithCompletedAndPendingTask(): string {
    const tasksFolder = mkdtempSync(`${tmpdir()}/catch-up-tasks-`);
    writeFileSync(`${tasksFolder}/1.json`, JSON.stringify({ id: "1", subject: "Fix the bug", status: "completed" }));
    writeFileSync(`${tasksFolder}/2.json`, JSON.stringify({ id: "2", subject: "Open work", status: "pending" }));
    writeFileSync(`${tasksFolder}/.lock`, "not json");
    return tasksFolder;
}

function getCompletedTasksDecisionByThreshold(name: string) {
    if (name === "item_0_from_0")
        return { choice: "task_1", probability: 0.9 };
    if (name === "item_1_from_0")
        return { choice: "task_1", probability: 0.4 };
    if (name === "done_0")
        return { choice: "yes", probability: 0.9 };
    if (name === "done_1")
        return { choice: "yes", probability: 0.4 };
    return { choice: "none", probability: 0.99 };
}

function getNoneDecisionWithHighProbability() {
    return { choice: "none", probability: 0.99 };
}

function getItemTexts(items: { text: string }[]): string[] {
    const texts: string[] = [];
    for (const item of items)
        texts.push(item.text);
    return texts;
}

function buildItemTexts(count: number): string[] {
    const texts: string[] = [];
    for (let index = 0; index < count; index++)
        texts.push(`item ${index}`);
    return texts;
}

async function assertCompletedTasksDropAboveThresholdOnly() {
    const tasksFolder = createTasksFolderWithCompletedAndPendingTask();
    const { client, requests } = buildFakeClient(getCompletedTasksDecisionByThreshold);
    const kept = await removeCompletedItems(client, buildItems("a", "b", "c"), tasksFolder, "not_done", []);
    assert.deepEqual(getItemTexts(kept), ["b", "c"]);
    const labels = requests[0].questions.item_0_from_0.criteria;
    assert.deepEqual(Object.keys(labels), ["task_1", "none"]);
    assert.equal(labels.task_1, "Fix the bug");
}

function buildCodeMirrorAnswers(request: FakeRequest, yesProbability: number): Record<string, unknown> {
    const answers: Record<string, unknown> = {};
    for (const name of Object.keys(request.questions)) {
        const isItemQuestion = name.startsWith("item_");
        if (isItemQuestion)
            answers[name] = { type: "choice", choice: "none", confidence: 0.55, probabilities: { none: 0.55, task_267: 0.45 } };
        const isDoneQuestion = name.startsWith("done_");
        if (isDoneQuestion)
            answers[name] = { type: "choice", choice: "yes", confidence: yesProbability, probabilities: { yes: yesProbability, no: 1 - yesProbability } };
    }
    return answers;
}

function buildCodeMirrorFixture(yesProbability: number) {
    const tasksFolder = mkdtempSync(`${tmpdir()}/catch-up-tasks-`);
    writeFileSync(`${tasksFolder}/267.json`, JSON.stringify({ id: "267", subject: "Decide: pin the 5 CodeMirror sub-packages to exact versions", description: "Pin all five.", status: "completed" }));
    const requests: FakeRequest[] = [];
    const client = {
        async systemOne(request: FakeRequest) {
            requests.push(request);
            return { answers: buildCodeMirrorAnswers(request, yesProbability) };
        },
    };
    return { client: client as unknown as TypeSafeClient, requests, tasksFolder };
}

async function assertCompletedDropsItemWhenYesNoCheckSaysYes() {
    const { client, requests, tasksFolder } = buildCodeMirrorFixture(0.9);
    const kept = await removeCompletedItems(client, buildItems("Pin the 5 CodeMirror sub-packages to exact versions?"), tasksFolder, "not_done", []);
    assert.deepEqual(kept, []);
    assert.equal(requests.length, 2);
    assert.deepEqual(Object.keys(requests[1].questions), ["done_0"]);
    assert.deepEqual(requests[1].state.tasks, { task_267: { subject: "Decide: pin the 5 CodeMirror sub-packages to exact versions", description: "Pin all five." } });
}

async function assertCompletedKeepsItemWhenYesNoCheckSaysNo() {
    const { client, tasksFolder } = buildCodeMirrorFixture(0.2);
    const kept = await removeCompletedItems(client, buildItems("Pin the 5 CodeMirror sub-packages to exact versions?"), tasksFolder, "not_done", []);
    assert.equal(kept.length, 1);
}

async function assertCompletedStepBatchesAtThreeQuestions() {
    const tasksFolder = mkdtempSync(`${tmpdir()}/catch-up-tasks-`);
    writeFileSync(`${tasksFolder}/1.json`, JSON.stringify({ id: "1", subject: "Fix the bug", status: "completed" }));
    const { client, requests } = buildFakeClient(getNoneDecisionWithHighProbability);
    const kept = await removeCompletedItems(client, buildItems(...buildItemTexts(7)), tasksFolder, "not_done", []);
    assert.equal(kept.length, 7);
    assert.equal(requests.length, 3);
    assert.equal(Object.keys(requests[0].questions).length, 3);
    assert.equal(Object.keys(requests[1].questions).length, 3);
    assert.equal(Object.keys(requests[2].questions).length, 1);
}

function main() {
    test("completed tasks drop an item only above the threshold", assertCompletedTasksDropAboveThresholdOnly);
    test("completed step drops an item when the yes/no check says yes", assertCompletedDropsItemWhenYesNoCheckSaysYes);
    test("completed step keeps an item when the yes/no check says no", assertCompletedKeepsItemWhenYesNoCheckSaysNo);
    test("completed step sends at most 3 questions per request", assertCompletedStepBatchesAtThreeQuestions);
}

if (import.meta.main) {
    main();
}
