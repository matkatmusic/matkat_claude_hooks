// test-helpers
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readWordLimit } from "./commentText.ts";

export function getScriptPath(): string {
    return join(import.meta.dirname, "commentLengthLimiter.ts");
}

// The word limit is a user setting, so the wrapped comment is built from it.
export function getLongComment(): string {
    const wordsAtLimit = "word ".repeat(readWordLimit()).trim();
    return ["// A wrapped comment starts here", `// ${wordsAtLimit}`, "const x = 1;"].join("\n");
}

export function executeStop(editedFiles: string[], extra: object): string {
    const home = mkdtempSync(join(tmpdir(), "reflow-stop-home-"));
    const stateDir = mkdtempSync(join(tmpdir(), "reflow-stop-state-"));
    writeFileSync(join(stateDir, "stop-session.json"), JSON.stringify({ editedFiles }));
    return execFileSync("bun", [getScriptPath()], {
        input: JSON.stringify({
            hook_event_name: "Stop", session_id: "stop-session", transcript_path: "/t/stop-session.jsonl",
            settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: stateDir, CLAUDE_HOOKS_REFLOW_MAX_REWRITES: "2" }, ...extra,
        }),
        env: { ...process.env, HOME: home },
        encoding: "utf8", stdio: ["pipe", "pipe", "ignore"],
    });
}

export function createFileWith(contents: string): string {
    const path = join(mkdtempSync(join(tmpdir(), "reflow-stop-")), "sample.ts");
    writeFileSync(path, contents);
    return path;
}
