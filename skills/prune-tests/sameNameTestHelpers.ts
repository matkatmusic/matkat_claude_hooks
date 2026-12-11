// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";

// A test file with one test. The expected value makes the function text differ.
export function createOneTestFileText(expectedValue: string): string {
    return `function assertA(): void {\n    assert.equal(${expectedValue}, ${expectedValue});\n}\ntest("test_a", assertA);\n`;
}

export function executeSameNameCommand(repoRoot: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/listSameNameTests.ts`], { cwd: repoRoot, encoding: "utf8" });
}
