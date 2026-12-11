// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function buildState(suffix: string, sessionId?: string) {
    return JSON.stringify({
        sessionId,
        not_done: [`not done ${suffix}`],
        nextSteps: { actions: [`action ${suffix}`], questions: [`question ${suffix}`] },
        traps: { rules: [`rule ${suffix}`], mistakes: [`mistake ${suffix}`] },
    });
}

export function createRootWithOutOfOrderStateFiles(): string {
    const root = mkdtempSync(`${tmpdir()}/catch-up-`);
    mkdirSync(`${root}/.idleState`);
    writeFileSync(`${root}/.idleState/2026-10-15-1000-bbbbbbbb.json`, buildState("new", "session-new"));
    writeFileSync(`${root}/.idleState/2026-10-15-0900-aaaaaaaa.json`, buildState("old", "session-old"));
    writeFileSync(`${root}/.idleState/2026-10-15-0800-notes.md`, "not json at all");
    return root;
}

export function buildVersion2State(suffix: string, version: number) {
    return JSON.stringify({
        version,
        sessionId: `session-${suffix}`,
        done: [{ item: `done ${suffix}`, files: ["a.ts"], isCommitted: true }],
        not_done: [`not done ${suffix}`],
        nextSteps: { actions: [`action ${suffix}`], questions: [`question ${suffix}`] },
        traps: { rules: [`rule ${suffix}`], mistakes: [`mistake ${suffix}`] },
    });
}
