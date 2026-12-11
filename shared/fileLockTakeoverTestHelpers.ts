// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createTeamFilePath(): string {
    const folder = mkdtempSync(`${tmpdir()}/file-lock-`);
    return join(folder, "team.json");
}

export function findDeadProcessId(): number {
    const finishedChild = spawnSync("true");
    return finishedChild.pid;
}
