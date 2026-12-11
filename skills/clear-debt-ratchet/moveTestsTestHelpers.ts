// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { moveTests } from "./moveTests.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

export class Blocks {
    private constructor() {}
    public static readonly header = `import { expect, test } from "bun:test";\nimport { getAll } from "./a.ts";\nimport { get } from "./aPart2.ts";\n`;
    public static readonly moved = `test("moved", () => {\n    expect(get()).toBe(2);\n});\n`;
    public static readonly kept = `test("kept", () => {\n    expect(getAll()).toBe(1);\n});\n`;
    public static readonly mixed = `test("mixed", () => {\n    expect(get() - getAll()).toBe(1);\n});\n`;
    public static readonly noName = `test("none", () => {\n    expect(1).toBe(1);\n});\n`;
}

// a.ts keeps getAll, the cut moved get to aPart2.ts.
export function executeMove(testBody: string, extraFiles: Record<string, string> = {}, maxFileLines = 150) {
    const files = { "a.ts": "export function getAll(): number { return 1; }\n", "aPart2.ts": "export function get(): number { return 2; }\n" };
    const repo = createSplitRepo({ ...files, "a.test.ts": `${Blocks.header}\n${testBody}`, ...extraFiles });
    return { repo, left: moveTests(repo, `${repo}/a.ts`, `${repo}/aPart2.ts`, maxFileLines) };
}

export function readTests(repo: string, name: string): string {
    return readFileSync(`${repo}/${name}`, "utf8");
}

function assertATestFilePassesAlone(repo: string, name: string): void {
    const run = spawnSync("bun", ["test", `${repo}/${name}`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
}

export function assertBothTestFilesPassAlone(repo: string): void {
    assertATestFilePassesAlone(repo, "a.test.ts");
    assertATestFilePassesAlone(repo, "aPart2.test.ts");
}

export function assertTheTestFileGoesToAHelperUnchanged(body: string): void {
    const { repo, left } = executeMove(body);
    assert.deepEqual(left, [`${repo}/a.test.ts`], body);
    assert.equal(readTests(repo, "a.test.ts"), `${Blocks.header}\n${body}`);
    assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
}
