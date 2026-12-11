// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function getWindowMs(): number {
    return 86400000;
}

function setModifiedTimeHoursAgo(path: string, nowMs: number, hoursAgo: number): void {
    const modifiedSeconds = (nowMs - hoursAgo * 60 * 60 * 1000) / 1000;
    utimesSync(path, modifiedSeconds, modifiedSeconds);
}

export function createFolderWithRecentAndOldFiles(nowMs: number): { folder: string; recent: string; old: string } {
    const folder = mkdtempSync(`${tmpdir()}/idle-state-`);
    const recent = `${folder}/recent.json`;
    const old = `${folder}/old.json`;
    writeFileSync(recent, "recent-secret-text");
    writeFileSync(old, "old-secret-text");
    writeFileSync(`${folder}/.gitignore`, "ignored-secret-text");
    setModifiedTimeHoursAgo(recent, nowMs, 1);
    setModifiedTimeHoursAgo(old, nowMs, 30);
    return { folder, recent, old };
}

export function createPromptProject(): { repo: string; stateDir: string; sessionId: string; transcriptPath: string; stateFilePath: string } {
    const repo = mkdtempSync(`${tmpdir()}/idle-state-prompt-`);
    const stateDir = mkdtempSync(`${tmpdir()}/idle-state-reader-state-`);
    mkdirSync(`${repo}/.git`);
    mkdirSync(`${repo}/.idleState`);
    const stateFilePath = `${repo}/.idleState/recent.json`;
    writeFileSync(stateFilePath, "{}");
    const randomNumber = Math.random();
    const randomText = randomNumber.toString(36);
    const randomSuffix = randomText.slice(2);
    const sessionId = `session-abc-${Date.now()}-${randomSuffix}`;
    return { repo, stateDir, sessionId, transcriptPath: `${repo}/${sessionId}.jsonl`, stateFilePath };
}

export function executeReader(project: { repo: string; stateDir: string; transcriptPath: string }, prompt: string): string {
    const result = spawnSync("bun", [new URL("./idleStateReader.ts", import.meta.url).pathname], {
        input: JSON.stringify({
            prompt,
            cwd: project.repo,
            transcript_path: project.transcriptPath,
            settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: project.stateDir, CLAUDE_HOOKS_IDLE_STATE_WINDOW_MS: String(getWindowMs()) },
        }),
        encoding: "utf8",
    });
    assert.equal(result.status, 0);
    return result.stdout;
}

export function readSavedFiles(project: { stateDir: string; sessionId: string }): string[] {
    const statePath = `${project.stateDir}/${project.sessionId}.json`;
    const savedFiles = JSON.parse(readFileSync(statePath, "utf8")).idleStateFiles;
    rmSync(project.stateDir, { recursive: true, force: true });
    return savedFiles;
}
