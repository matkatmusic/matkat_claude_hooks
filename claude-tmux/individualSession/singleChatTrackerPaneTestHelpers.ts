// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

export function createTrackerTestSession(t: TestContext, caseName: string): { pane: string; sessionName: string } {
    const sessionName = `tracker-test-${process.pid}-${caseName}`;
    const startResult = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(startResult.status, 0);
    function removeTrackerTestSession(): void {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    }
    t.after(removeTrackerTestSession);
    return { pane: startResult.stdout.trim(), sessionName };
}

export function findGlobalHookLineOfFolder(folder: string): string {
    const hookLines = spawnSync("tmux", ["show-hooks", "-g"], { encoding: "utf8" }).stdout.split("\n");
    for (const hookLine of hookLines) {
        const isFolderHookLine = hookLine.includes(folder);
        if (isFolderHookLine) {
            return hookLine;
        }
    }
    return "";
}

export function removeGlobalHooksOfFolder(folder: string): void {
    while (true) {
        const matchingLine = findGlobalHookLineOfFolder(folder);
        if (matchingLine === "") {
            return;
        }
        const index = /session-closed\[(\d+)\]/.exec(matchingLine)![1];
        spawnSync("tmux", ["set-hook", "-gu", `session-closed[${index}]`]);
    }
}

export function countGlobalHookLinesOfFolder(folder: string): number {
    const hookLines = spawnSync("tmux", ["show-hooks", "-g"], { encoding: "utf8" }).stdout.split("\n");
    let matchingLineCount = 0;
    for (const hookLine of hookLines) {
        const isFolderHookLine = hookLine.includes(folder);
        if (isFolderHookLine) {
            matchingLineCount++;
        }
    }
    return matchingLineCount;
}
