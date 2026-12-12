// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { getPythonCommand } from "../debt-ratchet/debtPython.ts";

export function assertPythonTestsPass(testFolder: string): void {
    const [command, ...commandArguments] = getPythonCommand();
    const runnerPath = resolve(import.meta.dirname, "../shared/runPythonTests.py");
    const result = spawnSync(command, [...commandArguments, "-B", runnerPath, testFolder], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Ran [1-9]\d* tests?/);
}
