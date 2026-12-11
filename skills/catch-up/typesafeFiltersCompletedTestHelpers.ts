// test-helpers
import { writeFileSync } from "node:fs";
import type { TypeSafeClient } from "@typesafe-ai/sdk";
import { createTasksFolder, type FakeRequest } from "./typesafeFiltersTestHelpers.ts";

export function createTasksFolderWithCompletedTask(): string {
    const tasksFolder = createTasksFolder();
    writeFileSync(`${tasksFolder}/1.json`, JSON.stringify({ id: "1", subject: "Fix the bug", status: "completed" }));
    return tasksFolder;
}

export function getNoneDecisionWithHighProbability() {
    return { choice: "none", probability: 0.99 };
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

export function buildCodeMirrorFixture(yesProbability: number) {
    const tasksFolder = createTasksFolder();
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
