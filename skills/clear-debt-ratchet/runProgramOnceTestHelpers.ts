// test-helpers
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
