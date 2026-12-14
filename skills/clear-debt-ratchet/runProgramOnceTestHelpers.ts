// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createFolder } from "./skillBodyTestHelper.ts";

// The fake program adds one line to counter.txt on each run, so a test can count the runs.
export function createFakeRepo(programBody: string): string {
    const repo = createFolder();
    writeFileSync(`${repo}/fake.ts`, `import { appendFileSync } from "node:fs";\nappendFileSync("counter.txt", "x\\n");\n${programBody}\n`);
    return repo;
}

export function executeOnce(repo: string, ...programArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/runProgramOnce.ts`, "1", `${repo}/fake.ts`, ...programArguments], { cwd: repo, encoding: "utf8" });
}

// Runs call 1 and then call 2. Gives the answer path of call 2.
export function executeWithThen(needsAgent: boolean): string {
    const repo = createFakeRepo(`console.log(JSON.stringify({ needsAgent: ${needsAgent} }));`);
    const run = executeOnce(repo, "--then", "2", `${repo}/fake.ts`);
    assert.equal(run.status, 0, run.stderr);
    return `${repo}/.claude_hooks/clear-debt-ratchet/answers/2.workflow.js`;
}

// A later call of the same run: its own number, so the program runs again.
export function executeSecondCall(repo: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/runProgramOnce.ts`, "2", `${repo}/fake.ts`], { cwd: repo, encoding: "utf8" });
}

export function getAnswerPath(repo: string): string {
    return `${repo}/.claude_hooks/clear-debt-ratchet/answers/1.workflow.js`;
}

// Runs the answer file like the workflow tool does: a constant meta line, then the body returns.
export function readAnswer(repo: string): Record<string, unknown> {
    const script = readFileSync(getAnswerPath(repo), "utf8").replace("export const meta", "const meta");
    return new Function(script)();
}
