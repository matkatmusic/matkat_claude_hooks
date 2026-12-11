// test-helpers
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

export function getStateDir() {
    const stateDir = `${tmpdir()}/ponytail-nudge-state-${process.pid}`;
    mkdirSync(stateDir, { recursive: true });
    return stateDir;
}

export function removeStateDir() {
    rmSync(getStateDir(), { recursive: true, force: true });
}

export function createSessionId(label: string) {
    const randomNumber = Math.random();
    const randomBase36Text = randomNumber.toString(36);
    const randomSuffix = randomBase36Text.slice(2);
    return `${label}-${Date.now()}-${randomSuffix}`;
}

export function executeHook(home: string, input: object) {
    return execFileSync("bun", [`${import.meta.dirname}/ponytailUltraNudge.ts`], {
        input: JSON.stringify({ settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: getStateDir() }, ...input }),
    });
}

export function readStateFile(session: string) {
    return JSON.parse(readFileSync(`${getStateDir()}/${session}.json`, "utf8"));
}
