// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

export function addBackgroundWindow(sessionName: string, command: string[]): string {
    const newWindow = spawnSync("tmux", ["new-window", "-d", "-P", "-F", "#{pane_id}", "-t", `=${sessionName}:`, ...command], { encoding: "utf8" });
    assert.equal(newWindow.status, 0, newWindow.stderr);
    return newWindow.stdout.trim();
}

export function listAllPaneIds(): string[] {
    const paneList = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8" });
    assert.equal(paneList.status, 0, paneList.stderr);
    return paneList.stdout.split("\n");
}
