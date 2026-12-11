// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

export function createTmuxCatSession(): { sessionId: string; pane: string } {
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-x", "300", "-y", "50", "-P", "-F", "#{session_id} #{pane_id}", "cat"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    const [sessionId, pane] = newSessionResult.stdout.trim().split(" ");
    return { sessionId, pane };
}
