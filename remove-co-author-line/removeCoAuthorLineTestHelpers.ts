// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function buildTrailer(): string {
    return "Co-Authored-By: Claude Sonnet <noreply@anthropic.com>";
}

export function spawnHook(command: string, cwd: string) {
    const input = JSON.stringify({ cwd, tool_input: { command, description: "make a commit" } });
    const hookFile = `${import.meta.dirname}/removeCoAuthorLine.ts`;
    return spawnSync("bun", [hookFile], { input, encoding: "utf8" });
}

export function executeHook(command: string, cwd = "/work/myRepo") {
    const hook = spawnHook(command, cwd);
    assert.equal(hook.status, 0, hook.stderr);
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}

export function assertDeny(command: string, cwd?: string): void {
    const output = executeHook(command, cwd);
    assert.equal(output?.permissionDecision, "deny");
    assert.equal(output.permissionDecisionReason, "Remove the Co-Authored-By line from the commit message, then commit again.");
    assert.equal(output.updatedInput, undefined);
}

export function writeMessageFolder(): string {
    const folder = mkdtempSync(`${tmpdir()}/co-author-line-`);
    mkdirSync(`${folder}/sub/repo`, { recursive: true });
    writeFileSync(`${folder}/message.txt`, `Fix bug\n\n${buildTrailer()}\n`);
    writeFileSync(`${folder}/clean.txt`, "Fix bug\n");
    writeFileSync(`${folder}/sub/clean.txt`, "Fix bug\n");
    writeFileSync(`${folder}/sub/sub.txt`, `${buildTrailer()}\n`);
    writeFileSync(`${folder}/sub/repo/inner.txt`, `${buildTrailer()}\n`);
    writeFileSync(`${folder}/sub/my message.txt`, `${buildTrailer()}\n`);
    return folder;
}

export function assertDenyForEach(commands: string[], cwd?: string): void {
    for (let i = 0; i < commands.length; i++)
        assertDeny(commands[i], cwd);
}

export function assertSilentForEach(commands: string[], cwd?: string): void {
    for (let i = 0; i < commands.length; i++)
        assert.equal(executeHook(commands[i], cwd), undefined, commands[i]);
}

export function assertDenyDecisionForEach(commands: string[], cwd: string): void {
    for (let i = 0; i < commands.length; i++)
        assert.equal(executeHook(commands[i], cwd)?.permissionDecision, "deny", commands[i]);
}
