// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

interface EmitterBlockArguments {
    roadmapFile: string;
    workFolder: string;
    factsFile: string;
}

export interface EmitterBlock {
    openCount: number;
    scriptPath: string;
    checkCommand: string;
    collectFactsCommand: string;
    args: EmitterBlockArguments;
}

function getEmitterPath(): string {
    return join(import.meta.dirname, "skillBodyEmitter.ts");
}

function executeGit(workingFolder: string, gitArguments: string[]): void {
    const result = spawnSync("git", gitArguments, { cwd: workingFolder, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
}

export function createFixture(): { homeFolder: string; repoFolder: string; taskFolder: string } {
    const rootFolder = mkdtempSync(join(tmpdir(), "roadmap-emitter-"));
    const homeFolder = join(rootFolder, "home");
    const taskFolder = join(homeFolder, ".claude", "tasks", "fakelist");
    mkdirSync(taskFolder, { recursive: true });
    mkdirSync(join(homeFolder, ".claude", "sessions"));
    mkdirSync(join(homeFolder, ".claude", "projects"));
    for (const [taskNumber, status] of [["10", "pending"], ["2", "in_progress"], ["3", "completed"]])
        writeFileSync(join(taskFolder, `${taskNumber}.json`), JSON.stringify({ id: taskNumber, subject: `task ${taskNumber}`, status }));
    const repoFolder = join(rootFolder, "my.repo");
    mkdirSync(repoFolder);
    executeGit(repoFolder, ["init", "-q"]);
    executeGit(repoFolder, ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"]);
    return { homeFolder, repoFolder: realpathSync(repoFolder), taskFolder };
}

export function executeEmitter(fixture: { homeFolder: string; repoFolder: string }, taskListId: string | undefined): string {
    const environment: Record<string, string> = { PATH: process.env.PATH as string, HOME: fixture.homeFolder, TMPDIR: tmpdir() };
    if (taskListId !== undefined)
        environment.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const result = spawnSync("bun", [getEmitterPath()], { cwd: fixture.repoFolder, env: environment, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

export function parseJsonBlock(output: string): EmitterBlock {
    const startMarker = "```json\n";
    const startIndex = output.indexOf(startMarker);
    assert.notEqual(startIndex, -1);
    const endIndex = output.indexOf("\n```", startIndex + startMarker.length);
    return JSON.parse(output.slice(startIndex + startMarker.length, endIndex));
}
