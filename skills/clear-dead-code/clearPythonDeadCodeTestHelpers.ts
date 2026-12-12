// test-helpers
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clearDeadCodeInPath } from "./clearDeadCode.ts";

export function createSourceFile(source: string | Buffer, fileName = "sample.py"): string {
    const path = join(mkdtempSync(join(tmpdir(), "clear-python-dead-code-")), fileName);
    writeFileSync(path, source);
    return path;
}

export function getClearedText(source: string, fileName = "sample.py"): string {
    const path = createSourceFile(source, fileName);
    clearDeadCodeInPath(path);
    return readFileSync(path, "utf8");
}

export function getToolOutput(path: string): string {
    return execFileSync("bun", [join(import.meta.dirname, "clearDeadCode.ts"), path], { encoding: "utf8" });
}

export function assertLineIsRemoved(statement: string): void {
    const source = `def get():\n    y = 1\n    # ${statement}\n    return y\n`;
    assert.equal(getClearedText(source), "def get():\n    y = 1\n    return y\n");
}

export function assertRunIsRemoved(run: string[]): void {
    assert.equal(getClearedText(`y = 1\n${run.join("\n")}\nz = 2\n`), "y = 1\nz = 2\n");
}

export function assertCommentIsKept(comment: string): void {
    assert.equal(getClearedText(`${comment}\n# y = 2\nkeep()\n`), `${comment}\nkeep()\n`);
}

export function assertStringIsKept(source: string): void {
    assert.equal(getClearedText(`${source}# y = 2\n`), source);
}

export function assertBlockIsRemoved(liveCode: string, commentLines: string[]): void {
    assert.equal(getClearedText(`${liveCode}${commentLines.join("\n")}\n`), liveCode);
}

export function assertBlockIsKept(liveCode: string, commentLines: string[]): void {
    const source = `${liveCode}${commentLines.join("\n")}\n`;
    assert.equal(getClearedText(source), source);
}
