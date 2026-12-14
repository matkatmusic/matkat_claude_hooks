// test-helpers
/* Out of use: S_TURN_OFF_OLD. getLongSourceText is in startSketchLapTestHelpers.ts now.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

// More lines than the line limit of each settings file, so the real startLap.ts splits it.
export function getLongSourceText(): string {
    return `export function getTotal(): number {\n    var total = 0;\n${"    total += 1;\n".repeat(1100)}    return total;\n}\n`;
}

export function executeStartLap(repo: string): { action: string; leftForYou: string[] } {
    const run = spawnSync("bun", [`${import.meta.dirname}/startLap.ts`, "2"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
}
*/
