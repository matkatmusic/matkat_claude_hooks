// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function getEmitterPath(): string {
    return join(import.meta.dirname, "skillBodyEmitter.ts");
}

function executeGit(workingFolder: string, gitArguments: string[]): void {
    const result = spawnSync("git", ["-c", "protocol.file.allow=always", ...gitArguments], { cwd: workingFolder, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
}

export function createGitRepo(parentFolder: string, name: string): string {
    const repoFolder = join(parentFolder, name);
    mkdirSync(repoFolder);
    executeGit(repoFolder, ["init", "-q"]);
    executeGit(repoFolder, ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"]);
    return realpathSync(repoFolder);
}

export function writeTask(taskFolder: string, taskId: string, status: string): void {
    writeFileSync(join(taskFolder, `${taskId}.json`), JSON.stringify({ id: taskId, subject: `task ${taskId}`, status }));
}

function createHomeWithTasks(rootFolder: string): string {
    const homeFolder = join(rootFolder, "home");
    const taskFolder = join(homeFolder, ".claude", "tasks", "fakelist");
    mkdirSync(taskFolder, { recursive: true });
    writeTask(taskFolder, "10", "pending");
    writeTask(taskFolder, "2", "pending");
    writeTask(taskFolder, "3", "completed");
    writeTask(taskFolder, "4", "in_progress");
    return homeFolder;
}

function executeEmitter(homeFolder: string, workingFolder: string, taskListId: string | undefined): string {
    const environment: Record<string, string> = { PATH: process.env.PATH as string, HOME: homeFolder };
    if (taskListId !== undefined)
        environment.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const result = spawnSync("bun", [getEmitterPath()], { cwd: workingFolder, env: environment, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

// The old names stay exported: other files import them.
export { executeGit as runGit, executeEmitter as runEmitter };

export function parseArgumentsBlock(output: string): Record<string, unknown> {
    const startMarker = "```json\n";
    const startIndex = output.indexOf(startMarker);
    assert.notEqual(startIndex, -1);
    const endIndex = output.indexOf("\n```", startIndex + startMarker.length);
    return JSON.parse(output.slice(startIndex + startMarker.length, endIndex));
}

export function createFixture(): { rootFolder: string; homeFolder: string; repoFolder: string } {
    const rootFolder = mkdtempSync(join(tmpdir(), "prune-emitter-"));
    const homeFolder = createHomeWithTasks(rootFolder);
    const repoFolder = createGitRepo(rootFolder, "my.repo");
    return { rootFolder, homeFolder, repoFolder };
}
