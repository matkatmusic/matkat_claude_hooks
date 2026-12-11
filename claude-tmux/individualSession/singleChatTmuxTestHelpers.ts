// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSingleChatEnvironmentFlags } from "./singleChat.ts";

// isTmuxSessionNameTaken reaches tmux_lib.run, which needs Bun, so it runs in a child process.
export function executeIsTmuxSessionNameTakenInChild(sessionName: string) {
    const code = `const { isTmuxSessionNameTaken } = await import("./claude-tmux/individualSession/singleChat.ts"); console.log(JSON.stringify(isTmuxSessionNameTaken(${JSON.stringify(sessionName)})));`;
    return spawnSync("bun", ["-e", code], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..", "..") });
}

export function createEnvironmentTestSession(t: TestContext, caseName: string): { pane: string; sessionName: string; outputFolder: string } {
    const sessionName = `environment-test-${process.pid}-${caseName}`;
    const outputFolder = mkdtempSync(join(tmpdir(), "environment-test-"));
    const environmentFlags = buildSingleChatEnvironmentFlags("leak test", 1, "sonnet", "/tmp", "");
    const startResult = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, ...environmentFlags, "cat"], { encoding: "utf8" });
    assert.equal(startResult.status, 0, startResult.stderr);
    function removeEnvironmentTestSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
        rmSync(outputFolder, { recursive: true, force: true });
    }
    t.after(removeEnvironmentTestSession);
    const pane = startResult.stdout.trim();
    return { pane, sessionName, outputFolder };
}

export function readEnvironmentNameFromNewWindow(sessionName: string, outputFolder: string, extraNewWindowFlags: string[]): string {
    const outputPath = join(outputFolder, "name.txt");
    const writeCommand = `printf '%s' "\${CLAUDE_TMUX_NAME:-none}" > '${outputPath}.part' && mv '${outputPath}.part' '${outputPath}'`;
    const newWindowResult = spawnSync("tmux", ["new-window", "-d", "-t", `=${sessionName}:`, ...extraNewWindowFlags, writeCommand], { encoding: "utf8" });
    assert.equal(newWindowResult.status, 0, newWindowResult.stderr);
    for (let attempt = 0; attempt < 50; attempt++) {
        const isOutputWritten = existsSync(outputPath);
        if (isOutputWritten)
            return readFileSync(outputPath, "utf8");
        spawnSync("sleep", ["0.1"]);
    }
    throw new Error("the new window never wrote its output file");
}
