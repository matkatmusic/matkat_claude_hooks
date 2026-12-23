// test-helpers Runs tmux and the pane scripts on a private tmux server.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { buildFakeChatCommand } from "../../diagramWalker/pool/helperPanesTestHelpers.ts";
import type { PoolBed } from "../../diagramWalker/pool/helperPoolTestHelpers.ts";

export function executeTmux(bed: PoolBed, tmuxArguments: string[]): string {
    const run = spawnSync("tmux", tmuxArguments, { encoding: "utf8", env: bed.environment });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}

// A run session with one helper pane.
export function createRunSession(bed: PoolBed): void {
    executeTmux(bed, ["new-session", "-d", "-x", "200", "-y", "50", "-s", "pool", ...buildFakeChatCommand("pool helper 1")]);
    bed.hasServer = true;
}

export function executeScript(bed: PoolBed, scriptPath: string, scriptArguments: string[]): void {
    const run = spawnSync("bun", [join(import.meta.dirname, scriptPath), ...scriptArguments], { encoding: "utf8", env: bed.environment });
    assert.equal(run.status, 0, run.stderr);
}
