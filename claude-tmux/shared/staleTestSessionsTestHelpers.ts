// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

export function readDeadProcessId(): number {
    const finishedProcess = spawnSync("true");
    return finishedProcess.pid;
}

export function createSession(t: TestContext, sessionName: string): void {
    const newSession = spawnSync("tmux", ["new-session", "-d", "-s", sessionName, "sleep", "60"]);
    assert.equal(newSession.status, 0);
    function stopTestSession() {
        spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    }
    t.after(stopTestSession);
}

export function existsSession(sessionName: string): boolean {
    const probe = spawnSync("tmux", ["has-session", "-t", `=${sessionName}`]);
    return probe.status === 0;
}
