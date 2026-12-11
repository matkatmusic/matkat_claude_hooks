#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { removeCompletedItems } from "./typesafeFiltersCompleted.ts";
import { buildFakeClient, buildItems, createTasksFolder, readItemTexts } from "./typesafeFiltersTestHelpers.ts";
import { getNoMatchDecision, writeCompletedTaskFiles } from "./typesafeFiltersCompletedTaskFilesTestHelpers.ts";

test("completed step keeps each question at 255 criteria or fewer", async () => {
    const tasksFolder = createTasksFolder();
    writeCompletedTaskFiles(tasksFolder, 300);
    const decisions = { item_0_from_254: { choice: "task_99", probability: 0.9 }, done_0: { choice: "yes", probability: 0.9 } };
    function getSecondGroupDecision(name: string) {
        return decisions[name as keyof typeof decisions] ?? getNoMatchDecision();
    }
    // sorted as text, 99.json sorts last, so task_99 sits in the second group
    const { client, requests } = buildFakeClient(getSecondGroupDecision);
    const kept = await removeCompletedItems(client, buildItems("a", "b"), tasksFolder, "not_done", []);
    assert.deepEqual(readItemTexts(kept), ["b"]);
    for (const request of requests)
        for (const name of Object.keys(request.questions))
            assert.ok(Object.keys(request.questions[name].criteria).length <= 255, `${name} has more than 255 criteria`);
});

test("completed step sorts task files by number", async () => {
    const tasksFolder = createTasksFolder();
    writeCompletedTaskFiles(tasksFolder, 255);
    writeFileSync(`${tasksFolder}/.lock`, "");
    writeFileSync(`${tasksFolder}/.highwatermark`, "255");
    const { client, requests } = buildFakeClient(getNoMatchDecision);
    await removeCompletedItems(client, buildItems("a"), tasksFolder, "not_done", []);
    let secondGroupCriteria: string[] = [];
    for (const request of requests) {
        const question = request.questions.item_0_from_254;
        if (question)
            secondGroupCriteria = Object.keys(question.criteria);
    }
    assert.deepEqual(secondGroupCriteria, ["task_255", "none"]);
});
