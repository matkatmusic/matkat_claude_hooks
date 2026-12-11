// test-helpers

// Builds the test files of the test split tests, and checks the split files.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

export function formatTest(value: string, title: string): string {
    return `test("t_${title}", () => {\n    expect(${value}).toBeDefined();\n});\n`;
}

// A test of 27 lines.
export function formatBigTest(value: string): string {
    const body = `    expect(${value}).toBeDefined();\n`.repeat(25);
    return `test("t_big", () => {\n${body}});\n`;
}

export function formatTests(value: string, count: number): string[] {
    const tests: string[] = [];
    for (let i = 1; i <= count; i++)
        tests.push(formatTest(value, `n${i}`));
    return tests;
}

export function formatTestFile(blocks: string[]): string {
    const names: string[] = [];
    for (const name of ["getValue1", "getValue3"]) {
        const isUsed = blocks.join("").includes(name);
        if (isUsed)
            names.push(name);
    }
    return `import { expect, test } from "bun:test";\nimport { ${names.join(", ")} } from "./a.ts";\n\n${blocks.join("\n")}`;
}

export function readText(repo: string, name: string): string {
    return readFileSync(`${repo}/${name}`, "utf8");
}

// Each file fits, holds a test and runs alone. Together they hold each test one time.
export function assertEachTestFileRuns(repo: string, names: string[], maxFileLines: number, testCount: number): void {
    let foundCount = 0;
    for (const name of names) {
        const path = name.startsWith("/") ? name : `${repo}/${name}`;
        const text = readFileSync(path, "utf8");
        assert.ok(text.trimEnd().split("\n").length <= maxFileLines, text);
        const fileCount = text.split("test(\"t_").length - 1;
        assert.ok(fileCount > 0, path);
        foundCount += fileCount;
        const run = spawnSync("bun", ["test", path], { cwd: repo, encoding: "utf8" });
        assert.equal(run.status, 0, run.stderr);
    }
    assert.equal(foundCount, testCount);
}
