// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { strict as assert } from "node:assert";
import type { FakeRequest } from "./typesafeFiltersTestHelpers.ts";

export function collectTexts(items: { text: string }[]): string[] {
    const texts: string[] = [];
    for (const item of items)
        texts.push(item.text);
    return texts;
}

export function getNoDecision() {
    return { choice: "no", probability: 0.9 };
}

export function getMemoryNoneDecision(name: string) {
    const isMemoryQuestion = name.includes("_memory_from_");
    if (isMemoryQuestion)
        return { choice: "none", probability: 0.9 };
    return getNoDecision();
}

export function getThresholdDecision(name: string) {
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

export function getSplitDecision(name: string) {
    const isKnownMemoryQuestion = name.endsWith("_memory_from_254");
    if (isKnownMemoryQuestion)
        return { choice: "known.md", probability: 0.9 };
    return getMemoryNoneDecision(name);
}

export function writeExtraMemoryFiles(memoryFolder: string): void {
    for (let number = 0; number < 256; number++)
        writeFileSync(`${memoryFolder}/extra-${String(number).padStart(3, "0")}.md`, `description: extra memory ${number}\n`);
}

export function assertEveryMemoryQuestionHasAtMost255Criteria(requests: FakeRequest[]): void {
    for (const request of requests) {
        for (const name of Object.keys(request.questions)) {
            const isMemoryQuestion = name.includes("_memory");
            const criteriaCount = Object.keys(request.questions[name].criteria).length;
            if (isMemoryQuestion)
                assert.ok(criteriaCount <= 255, `${name} has ${criteriaCount} criteria`);
        }
    }
}

export function buildTrapFolders(withMemory: boolean, withProjectClaudeMd: boolean) {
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
