// test-helpers
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function executeScript(toolInput: object, stateDirectory: string): string {
    const scriptPath = join(import.meta.dirname, "commentCombinerLogger.ts");
    return execFileSync("bun", [scriptPath], {
        input: JSON.stringify({ tool_name: "Edit", tool_input: toolInput, transcript_path: "/t/post-session.jsonl", settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: stateDirectory } }),
        encoding: "utf8", stdio: ["pipe", "pipe", "ignore"],
    });
}

export function createStateDirectory(): string {
    return mkdtempSync(join(tmpdir(), "reflow-state-"));
}

export function createFileWith(contents: string): string {
    const path = join(mkdtempSync(join(tmpdir(), "reflow-post-")), "sample.ts");
    writeFileSync(path, contents);
    return path;
}
