#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { removeCompletedItems } from "./typesafeFiltersCompleted.ts";
import { buildFakeClient, buildItems, readItemTexts } from "./typesafeFiltersTestHelpers.ts";
import { buildCodeMirrorFixture, createTasksFolderWithCompletedTask, getNoneDecisionWithHighProbability } from "./typesafeFiltersCompletedTestHelpers.ts";

test("completed tasks drop an item only above the threshold", async () => {
    const tasksFolder = createTasksFolderWithCompletedTask();
    writeFileSync(`${tasksFolder}/2.json`, JSON.stringify({ id: "2", subject: "Open work", status: "pending" }));
    writeFileSync(`${tasksFolder}/.lock`, "not json");
    const decisions = { item_0_from_0: { choice: "task_1", probability: 0.9 }, item_1_from_0: { choice: "task_1", probability: 0.4 }, done_0: { choice: "yes", probability: 0.9 }, done_1: { choice: "yes", probability: 0.4 } };
    function getDecisionByThreshold(name: string) {
        return decisions[name as keyof typeof decisions] ?? getNoneDecisionWithHighProbability();
    }
    const { client, requests } = buildFakeClient(getDecisionByThreshold);
    const kept = await removeCompletedItems(client, buildItems("a", "b", "c"), tasksFolder, "not_done", []);
    assert.deepEqual(readItemTexts(kept), ["b", "c"]);
    const labels = requests[0].questions.item_0_from_0.criteria;
    assert.deepEqual(Object.keys(labels), ["task_1", "none"]);
    assert.equal(labels.task_1, "Fix the bug");
});

test("completed step drops an item when the yes/no check says yes", async () => {
    const { client, requests, tasksFolder } = buildCodeMirrorFixture(0.9);
    const kept = await removeCompletedItems(client, buildItems("Pin the 5 CodeMirror sub-packages to exact versions?"), tasksFolder, "not_done", []);
    assert.deepEqual(kept, []);
    assert.equal(requests.length, 2);
    assert.deepEqual(Object.keys(requests[1].questions), ["done_0"]);
    assert.deepEqual(requests[1].state.tasks, { task_267: { subject: "Decide: pin the 5 CodeMirror sub-packages to exact versions", description: "Pin all five." } });
});

test("completed step keeps an item when the yes/no check says no", async () => {
    const { client, tasksFolder } = buildCodeMirrorFixture(0.2);
    const kept = await removeCompletedItems(client, buildItems("Pin the 5 CodeMirror sub-packages to exact versions?"), tasksFolder, "not_done", []);
    assert.equal(kept.length, 1);
});

test("completed step sends at most 3 questions per request", async () => {
    const tasksFolder = createTasksFolderWithCompletedTask();
    const { client, requests } = buildFakeClient(getNoneDecisionWithHighProbability);
    const texts: string[] = [];
    for (let index = 0; index < 7; index++)
        texts.push(`item ${index}`);
    const kept = await removeCompletedItems(client, buildItems(...texts), tasksFolder, "not_done", []);
    assert.equal(kept.length, 7);
    assert.equal(requests.length, 3);
    assert.equal(Object.keys(requests[0].questions).length, 3);
    assert.equal(Object.keys(requests[1].questions).length, 3);
    assert.equal(Object.keys(requests[2].questions).length, 1);
});
