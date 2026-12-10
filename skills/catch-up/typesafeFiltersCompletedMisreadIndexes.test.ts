#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { removeCompletedItems } from "./typesafeFiltersCompleted.ts";
import { buildItems, createTasksFolder, readItemTexts } from "./typesafeFiltersTestHelpers.ts";
import type { FakeRequest } from "./typesafeFiltersTestHelpers.ts";
import type { TypeSafeClient } from "@typesafe-ai/sdk";

function writeCompletedTaskSubjects(tasksFolder: string): void {
    const subjects: Record<string, string> = {
        "179": "Run the full test suite after the lookUp rename",
        "192": "Stage getValue and the second copy test after the other chat stages readValue",
        "196": "Stage the catch-up sessionId change with the other chat's catch-up work",
        "374": "User pushes tmux_lib, then claude_hooks, then dotfiles",
    };
    for (const id of Object.keys(subjects))
        writeFileSync(`${tasksFolder}/${id}.json`, JSON.stringify({ id, subject: subjects[id], status: "completed" }));
}

function getMisreadItemTexts(): string[] {
    return [
        "Wait for the user to say the labels are done",
        "Run the full test suite after the rename",
        "User pushes tmux_lib, claude_hooks, dotfiles in that order",
        "Stage the catch-up files with the other chat's work when the user says (task #196)",
    ];
}

function getTaskForText(texts: string[]): Record<string, string> {
    return { [texts[1]]: "task_179", [texts[2]]: "task_374", [texts[3]]: "task_196" };
}

function findItemText(texts: string[], instructions: string): string {
    for (const text of texts) {
        const isQuoted = instructions.includes(JSON.stringify(text));
        if (isQuoted)
            return text;
    }
    const indexMatch = instructions.match(/items\[(\d+)\]/);
    return texts[Number(indexMatch![1]) + 1];
}

function buildDoneAnswer(instructions: string, rightTask: string | undefined) {
    const namedTask = instructions.match(/tasks\.(task_\d+)/)![1];
    const yes = namedTask === rightTask ? 0.9 : 0.2;
    return { type: "choice", choice: "yes", confidence: yes, probabilities: { yes, no: 1 - yes } };
}

function buildPickAnswer(rightTask: string | undefined) {
    const probabilities: Record<string, number> = { none: 0.2 };
    if (rightTask !== undefined)
        probabilities[rightTask] = 0.8;
    return { type: "choice", choice: "none", confidence: 0.2, probabilities };
}

function buildMisreadingAnswer(texts: string[], taskForText: Record<string, string>, name: string, instructions: string) {
    const text = findItemText(texts, instructions);
    const rightTask = taskForText[text];
    const isDoneQuestion = name.startsWith("done_");
    if (isDoneQuestion)
        return buildDoneAnswer(instructions, rightTask);
    return buildPickAnswer(rightTask);
}

function buildMisreadingClient(texts: string[], taskForText: Record<string, string>): TypeSafeClient {
    const modelClient = {
        async systemOne(request: FakeRequest) {
            const answers: Record<string, unknown> = {};
            for (const name of Object.keys(request.questions))
                answers[name] = buildMisreadingAnswer(texts, taskForText, name, request.questions[name].instructions);
            return { answers };
        },
    };
    return modelClient as unknown as TypeSafeClient;
}

async function assertCompletedStepDropsItemsWhenModelMisreadsArrayIndexes() {
    const tasksFolder = createTasksFolder();
    writeCompletedTaskSubjects(tasksFolder);
    const texts = getMisreadItemTexts();
    const taskForText = getTaskForText(texts);
    // a model that reads items[N] as the next item but reads quoted item text correctly
    const modelClient = buildMisreadingClient(texts, taskForText);
    const kept = await removeCompletedItems(modelClient, buildItems(...texts), tasksFolder, "actions", []);
    assert.deepEqual(readItemTexts(kept), [texts[0]]);
}

function main(): void {
    test("completed step drops covered items even when the model misreads array indexes", assertCompletedStepDropsItemsWhenModelMisreadsArrayIndexes);
}

if (import.meta.main) {
    main();
}
