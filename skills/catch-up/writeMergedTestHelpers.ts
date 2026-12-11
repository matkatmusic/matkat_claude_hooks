// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function buildInput(files: string[]) {
    return { not_done: ["a"], actions: ["b"], questions: ["c"], rules: ["d"], mistakes: ["e"], files };
}

export function buildRoot() {
    const root = mkdtempSync(`${tmpdir()}/catch-up-`);
    mkdirSync(`${root}/.idleState`);
    writeFileSync(`${root}/.idleState/2026-10-15-0900-aaaaaaaa.json`, JSON.stringify({
        not_done: [],
        nextSteps: { actions: [], questions: [] },
        traps: { rules: [], mistakes: [] },
    }));
    return root;
}
