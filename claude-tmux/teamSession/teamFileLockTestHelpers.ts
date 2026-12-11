// test-helpers
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createTeamFilePath(): string {
    return join(mkdtempSync(join(tmpdir(), "team-")), "t.json");
}

export function spawnLockingChild(teamFilePath: string): ChildProcess {
    const childCode = `const { createTeamFileLock } = await import(${JSON.stringify(new URL("./teamFile.ts", import.meta.url).href)}); createTeamFileLock(${JSON.stringify(teamFilePath)});`;
    return spawn(process.execPath, ["--input-type=module", "-e", childCode], { stdio: "inherit" });
}

export function waitOneSecond(): Promise<unknown> {
    return new Promise((resolve) => setTimeout(resolve, 1000));
}

export function createDeadOwnerLockWithTakeover(): { teamFilePath: string; deadProcessId: string } {
    const deadProcessId = spawnSync("sh", ["-c", "echo $$"]).stdout.toString().trim();
    const teamFilePath = createTeamFilePath();
    mkdirSync(`${teamFilePath}.lock/takeover`, { recursive: true });
    writeFileSync(`${teamFilePath}.lock/pid`, deadProcessId);
    return { teamFilePath, deadProcessId };
}

export async function stopChildAndWaitForExit(child: ChildProcess): Promise<void> {
    const childExit = once(child, "exit");
    child.kill();
    await childExit;
}
