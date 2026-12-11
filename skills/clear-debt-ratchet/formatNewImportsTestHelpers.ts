// test-helpers

// Compares import lines, and splits a file that uses one import in each function.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createSource } from "./formatNewFileText.ts";
import { formatNewImports, listImportDeclarations } from "./formatNewImports.ts";
import { executeFile, executeSplit } from "./splitLongFilesTestHelpers.ts";

export function assertImports(oldText: string, actionText: string, expected: string[]): void {
    const actionImports = listImportDeclarations(createSource("/repo/aPart2.ts", actionText));
    assert.deepEqual(formatNewImports(createSource("/repo/a.ts", oldText), actionImports), expected);
}

function formatUser(name: string): string {
    return `export function ${name}(): void {\n    assert.ok(true);\n    // a\n    // b\n    // c\n    // d\n}\n`;
}

export async function assertTheSplitKeepsTheImport(importLine: string): Promise<void> {
    const text = `${importLine}\n\n${formatUser("getOne")}\n${formatUser("getTwo")}\n${formatUser("getThree")}`;
    const { repo } = await executeSplit({ "a.ts": text }, ["a.ts"], 20);
    for (const name of ["a.ts", "aPart2.ts"]) {
        const newText = readFileSync(`${repo}/${name}`, "utf8");
        assert.ok(newText.startsWith(`${importLine}\n`), newText);
        executeFile(`${repo}/${name}`);
    }
}
