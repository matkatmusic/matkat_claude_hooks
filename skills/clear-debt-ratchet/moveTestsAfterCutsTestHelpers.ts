// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

export function listValueNames(): string[] {
    const names: string[] = [];
    for (let i = 1; i <= 13; i++)
        names.push(`getValue${i}`);
    return names;
}

export function formatNameTests(names: string[]): string {
    let testText = `import { expect, test } from "bun:test";\nimport { ${names.join(", ")} } from "./a.ts";\n`;
    for (const name of names)
        testText += `\ntest("t_${name}", () => {\n    expect(${name}()).toBe(1);\n});\n`;
    return testText;
}

// Gives the number of tests in the test file of one part.
export function assertTheTestsFollowTheCode(repo: string, stem: string, names: string[]): number {
    const code = readFileSync(`${repo}/${stem}.ts`, "utf8");
    const tests = readFileSync(`${repo}/${stem}.test.ts`, "utf8");
    for (const name of names)
        assert.equal(tests.includes(`test("t_${name}"`), code.includes(`function ${name}(`), `${stem} ${name}`);
    const run = spawnSync("bun", ["test", `${repo}/${stem}.test.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return tests.split("test(\"t_").length - 1;
}
