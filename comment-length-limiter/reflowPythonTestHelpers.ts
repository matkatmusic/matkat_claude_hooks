// test-helpers
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { applyReflowToFile } from "./reflowComments.ts";

export function createPythonFile(lines: string[]): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/reflow python-`));
    writeFileSync(`${folder}/a.py`, lines.join("\n"));
    return `${folder}/a.py`;
}

export function readJoinedPythonText(path: string): string {
    applyReflowToFile(path);
    return readFileSync(path, "utf8");
}

export function assertPythonFileIsKept(lines: string[]): void {
    const path = createPythonFile(lines);
    assert.deepEqual(applyReflowToFile(path), []);
    assert.equal(readFileSync(path, "utf8"), lines.join("\n"));
}
