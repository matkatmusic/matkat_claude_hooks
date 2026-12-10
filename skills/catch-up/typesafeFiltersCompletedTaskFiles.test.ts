#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { removeCompletedItems } from "./typesafeFiltersCompleted.ts";
import { buildFakeClient, buildItems, createTasksFolder, readItemTexts } from "./typesafeFiltersTestHelpers.ts";
import type { FakeRequest } from "./typesafeFiltersTestHelpers.ts";

function writeCompletedTaskFiles(tasksFolder: string, lastId: number): void {
    for (let id = 1; id <= lastId; id++)
        writeFileSync(`${tasksFolder}/${id}.json`, JSON.stringify({ id: String(id), subject: `Task ${id}`, status: "completed" }));
}

function getSecondGroupDecision(name: string): { choice: string; probability: number } {
    if (name === "item_0_from_254")
        return { choice: "task_99", probability: 0.9 };
    if (name === "done_0")
        return { choice: "yes", probability: 0.9 };
    return { choice: "none", probability: 0.99 };
}

function getNoMatchDecision(): { choice: string; probability: number } {
    return { choice: "none", probability: 0.99 };
}

function assertEveryQuestionHasAtMostTwoHundredFiftyFiveCriteria(request: FakeRequest): void {
    for (const name of Object.keys(request.questions)) {
        const criteriaCount = Object.keys(request.questions[name].criteria).length;
        assert.ok(criteriaCount <= 255, `${name} has ${criteriaCount} criteria`);
    }
}

async function assertCompletedStepSplitsTasksAtTwoHundredFiftyFiveCriteria() {
    const tasksFolder = createTasksFolder();
    writeCompletedTaskFiles(tasksFolder, 300);
    // sorted as text, 99.json sorts last, so task_99 sits in the second group
    const { client, requests } = buildFakeClient(getSecondGroupDecision);
    const kept = await removeCompletedItems(client, buildItems("a", "b"), tasksFolder, "not_done", []);
    assert.deepEqual(readItemTexts(kept), ["b"]);
    for (const request of requests)
        assertEveryQuestionHasAtMostTwoHundredFiftyFiveCriteria(request);
}

function readSecondGroupCriteria(requests: FakeRequest[]): string[] {
    let secondGroupCriteria: string[] = [];
    for (const request of requests) {
        const question = request.questions.item_0_from_254;
        if (question)
            secondGroupCriteria = Object.keys(question.criteria);
    }
    return secondGroupCriteria;
}

async function assertCompletedStepSortsTaskFilesByNumber() {
    const tasksFolder = createTasksFolder();
    writeCompletedTaskFiles(tasksFolder, 255);
    writeFileSync(`${tasksFolder}/.lock`, "");
    writeFileSync(`${tasksFolder}/.highwatermark`, "255");
    const { client, requests } = buildFakeClient(getNoMatchDecision);
    await removeCompletedItems(client, buildItems("a"), tasksFolder, "not_done", []);
    assert.deepEqual(readSecondGroupCriteria(requests), ["task_255", "none"]);
}

function main(): void {
    test("completed step keeps each question at 255 criteria or fewer", assertCompletedStepSplitsTasksAtTwoHundredFiftyFiveCriteria);
    test("completed step sorts task files by number", assertCompletedStepSortsTaskFilesByNumber);
}

if (import.meta.main) {
    main();
}
