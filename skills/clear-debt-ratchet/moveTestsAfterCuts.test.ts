#!/usr/bin/env bun
// splitLongFiles moves each test to the test file of its function, also after two cuts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { splitLongFiles } from "./splitLongFiles.ts";
import { createSplitRepo, formatFunctions } from "./splitTestHelper.ts";

function listValueNames(): string[] {
    const names: string[] = [];
    for (let i = 1; i <= 13; i++)
        names.push(`getValue${i}`);
    return names;
}

function formatNameTests(names: string[]): string {
    let testText = `import { expect, test } from "bun:test";\nimport { ${names.join(", ")} } from "./a.ts";\n`;
    for (const name of names)
        testText += `\ntest("t_${name}", () => {\n    expect(${name}()).toBe(1);\n});\n`;
    return testText;
}

// Gives the number of tests in the test file of one part.
function assertTheTestsFollowTheCode(repo: string, stem: string, names: string[]): number {
    const code = readFileSync(`${repo}/${stem}.ts`, "utf8");
    const tests = readFileSync(`${repo}/${stem}.test.ts`, "utf8");
    for (const name of names)
        assert.equal(tests.includes(`test("t_${name}"`), code.includes(`function ${name}(`), `${stem} ${name}`);
    const run = spawnSync("bun", ["test", `${repo}/${stem}.test.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return tests.split("test(\"t_").length - 1;
}

// 13 functions of 14 lines with a limit of 80 need Part2 and Part3.
function assertEachTestFollowsItsFunctionAlsoAfterTwoCuts(): void {
    const names = listValueNames();
    const repo = createSplitRepo({ "a.ts": formatFunctions(13, 14), "a.test.ts": formatNameTests(names) });
    splitLongFiles(repo, [`${repo}/a.ts`], 80);
    let testCount = 0;
    for (const stem of ["a", "aPart2", "aPart3"])
        testCount += assertTheTestsFollowTheCode(repo, stem, names);
    assert.equal(testCount, 13);
}

function main(): void {
    test("test_each_test_follows_its_function_also_after_two_cuts", { timeout: 60000 }, assertEachTestFollowsItsFunctionAlsoAfterTwoCuts);
}

if (import.meta.main) {
    main();
}
