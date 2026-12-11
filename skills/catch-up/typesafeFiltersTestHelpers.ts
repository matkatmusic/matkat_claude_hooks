// test-helpers
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import type { TypeSafeClient } from "@typesafe-ai/sdk";

interface Decision { choice: string; probability: number }
interface FakeQuestion { instructions: string; criteria: Record<string, unknown> }
export interface FakeRequest { questions: Record<string, FakeQuestion>; state: Record<string, unknown> }

function buildFakeAnswer(decision: Decision) {
    return {
        type: "choice",
        choice: decision.choice,
        confidence: decision.probability,
        probabilities: { [decision.choice]: decision.probability },
    };
}

function buildFakeAnswers(request: FakeRequest, decide: (name: string, instructions: string) => Decision) {
    const answers: Record<string, unknown> = {};
    for (const name of Object.keys(request.questions)) {
        const decision = decide(name, request.questions[name].instructions);
        answers[name] = buildFakeAnswer(decision);
    }
    return answers;
}

export function buildFakeClient(decide: (name: string, instructions: string) => Decision) {
    const requests: FakeRequest[] = [];
    const client = {
        async systemOne(request: FakeRequest) {
            requests.push(request);
            return { answers: buildFakeAnswers(request, decide) };
        },
    };
    return { client: client as unknown as TypeSafeClient, requests };
}

export function getNoDecision() {
    return { choice: "no", probability: 0.9 };
}

export function createTasksFolder(): string {
    return mkdtempSync(`${tmpdir()}/catch-up-tasks-`);
}

export function readItemTexts(items: { text: string }[]): string[] {
    const itemTexts: string[] = [];
    for (const item of items)
        itemTexts.push(item.text);
    return itemTexts;
}

export function buildItems(...texts: string[]) {
    const items: { text: string; file: string; sessionId: string }[] = [];
    for (const text of texts)
        items.push({ text, file: "2026-10-15-0900-aaaaaaaa", sessionId: "s" });
    return items;
}
