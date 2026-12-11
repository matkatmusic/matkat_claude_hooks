// test-helpers
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

export function isTypescriptLoadedByJoin(fileName: string, source: string): boolean {
    const reflowModulePath = join(import.meta.dirname, "reflowSource.ts");
    // A fresh process, so no other test has loaded typescript already.
    const script = `
        const { applyReflowToSource } = require(${JSON.stringify(reflowModulePath)});
        applyReflowToSource(${JSON.stringify(source)}, ${JSON.stringify(fileName)});
        console.log(Object.keys(require.cache).some((key) => key.includes("node_modules/typescript/")));
    `;
    const run = spawnSync(process.execPath, ["-e", script], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim() === "true";
}
