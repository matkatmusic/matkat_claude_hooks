#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { removeCompletedItems } from "./typesafeFiltersCompleted.ts";
import { buildItems, createTasksFolder, readItemTexts } from "./typesafeFiltersTestHelpers.ts";
import { buildMisreadingClient, getMisreadItemTexts, getTaskForText, writeCompletedTaskSubjects } from "./typesafeFiltersCompletedMisreadIndexesTestHelpers.ts";

test("completed step drops covered items even when the model misreads array indexes", async () => {
    const tasksFolder = createTasksFolder();
    writeCompletedTaskSubjects(tasksFolder);
    const texts = getMisreadItemTexts();
    const taskForText = getTaskForText(texts);
    // a model that reads items[N] as the next item but reads quoted item text correctly
    const modelClient = buildMisreadingClient(texts, taskForText);
    const kept = await removeCompletedItems(modelClient, buildItems(...texts), tasksFolder, "actions", []);
    assert.deepEqual(readItemTexts(kept), [texts[0]]);
});
