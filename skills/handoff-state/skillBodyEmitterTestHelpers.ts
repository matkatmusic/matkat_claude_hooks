// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { buildSkillBody } from "./skillBodyEmitter.ts";

export function getSessionId(): string {
    return "abcdef12-3456-7890-abcd-ef1234567890";
}

export function getTemplatePath(): string {
    return resolve(import.meta.dirname, "../../shared/idle-state-template.json");
}

export function getEmitterPath(): string {
    return join(import.meta.dirname, "skillBodyEmitter.ts");
}

export function createFolder(): string {
    return realpathSync(mkdtempSync(join(tmpdir(), "handoff body ")));
}

export function executeGit(folder: string, args: string[]): void {
    const settings = ["-c", "user.name=test", "-c", "user.email=test@test", "-c", "protocol.file.allow=always"];
    const result = spawnSync("git", ["-C", folder, ...settings, ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

export function createRepo(): string {
    const repo = createFolder();
    executeGit(repo, ["init", "-q"]);
    executeGit(repo, ["commit", "-q", "--allow-empty", "-m", "first"]);
    return repo;
}

export function buildBodyIn(folder: string): string {
    return buildSkillBody(getSessionId(), folder, new Date(2026, 0, 5, 7, 3), getTemplatePath());
}

export function assertDefaultPathIsInRoot(workingFolder: string, projectRoot: string): void {
    const body = buildBodyIn(workingFolder);
    const defaultPath = `${projectRoot}/.idleState/2026-01-05-0703-abcdef12.json`;
    assert.ok(body.includes(`\`${defaultPath}\``), body);
}
