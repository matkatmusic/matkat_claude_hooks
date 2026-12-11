// test-helpers
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function getStatusPath(): string {
    return join(import.meta.dirname, "status.ts");
}

export function getRedEscape(): string {
    return "\x1b[31m";
}

export function createStatusTree(): string {
    const root = mkdtempSync(join(tmpdir(), "status-line-test-"));
    cpSync(join(import.meta.dirname, "..", "shared"), join(root, "shared"), { recursive: true });
    cpSync(import.meta.dirname, join(root, "status-line"), { recursive: true });
    mkdirSync(join(root, "dispatcher"));
    const dispatch = { enablements: {}, values: { shared: { CLAUDE_HOOKS_SESSION_STATE_DIR: join(root, "state") } }, hooks: [] };
    writeFileSync(join(root, "dispatcher", "dispatch.json"), JSON.stringify(dispatch));
    return root;
}

export function createSessionId(): string {
    const randomNumber = Math.random();
    const randomText = randomNumber.toString(36);
    const randomSuffix = randomText.slice(2);
    return `status-line-test-${Date.now()}-${randomSuffix}`;
}

export function executeScript(scriptPath: string, input: object) {
    const result = spawnSync("bun", [scriptPath], {
        input: JSON.stringify(input),
        encoding: "utf8",
    });
    return result;
}

export function createStatusInput(displayName: string, sessionId: string) {
    return { session_id: sessionId, model: { id: "x", display_name: displayName }, workspace: { current_dir: tmpdir() } };
}
