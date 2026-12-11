#!/usr/bin/env bun
// buildSplitTexts gives the new text of each file that a cut changes.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSplitTexts } from "./moveToNewFile.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

function getOldText(): string {
    return `// header of a
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function getOne(): number {
    return getTwo().length + getThree();
}

// doc of getTwo
function getTwo(): string {
    return readFileSync(join("a", "b"), "utf8") + getOne();
}

export function getThree(): number { return 3; }
`;
}

// The cut is the blank line 8, below getOne.
function buildTexts(): { repo: string; texts: Map<string, string> } {
    const repo = createSplitRepo({ "a.ts": getOldText(),"b.test.ts": `import { getThree } from "./a.ts";\ngetThree();\n` });
    return { repo, texts: buildSplitTexts(repo, `${repo}/a.ts`, 8, `${repo}/aPart2.ts`)! };
}

function assertTheNewFileHoldsTheImportsAndTheMovedText(): void {
    const { repo, texts } = buildTexts();
    // the moved text is the old text, with one added export, and no header
    const moved = `// doc of getTwo
export function getTwo(): string {
    return readFileSync(join("a", "b"), "utf8") + getOne();
}

export function getThree(): number { return 3; }
`;
    const imports = `import { readFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { getOne } from "./a.ts";`;
    assert.equal(texts.get(`${repo}/aPart2.ts`), `${imports}\n\n${moved}`);
}

function assertTheOldFileLosesTheMovedCodeAndTheUnusedImports(): void {
    const { repo, texts } = buildTexts();
    const expected = `// header of a
import { getTwo, getThree } from "./aPart2.ts";

export function getOne(): number {
    return getTwo().length + getThree();
}
`;
    assert.equal(texts.get(`${repo}/a.ts`), expected);
}

function assertATestFileImportsTheNewPath(): void {
    const { repo, texts } = buildTexts();
    assert.equal(texts.get(`${repo}/b.test.ts`), `import { getThree } from "./aPart2.ts";\ngetThree();\n`);
}

// The cut is the blank line 8: the comment block above it belongs to the old file.
function assertACommentAboveTheCutStaysInTheOldFile(): void {
    const oldText = "export function getOne(): number {\n    return 1; // note\n}\n\n// function getOld(): number {\n//     return 0;\n// }\n\nexport function getTwo(): number { return 2; }\n";
    const repo = createSplitRepo({ "a.ts": oldText });
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, 8, `${repo}/aPart2.ts`)!;
    assert.equal(texts.get(`${repo}/a.ts`), "export function getOne(): number {\n    return 1; // note\n}\n\n// function getOld(): number {\n//     return 0;\n// }\n");
    assert.equal(texts.get(`${repo}/aPart2.ts`), "export function getTwo(): number { return 2; }\n");
}

// The comment is on the last line of the code that stays.
function assertACommentAfterTheLastKeptStatementStaysOneTime(): void {
    const oldText = "export const ONE = 1; // first\n\nexport function getTwo(): number { return 2; }\n";
    const repo = createSplitRepo({ "a.ts": oldText });
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, 2, `${repo}/aPart2.ts`)!;
    assert.equal(texts.get(`${repo}/a.ts`), "export const ONE = 1; // first\n");
}

// The cut is the blank line 6. Each comment stays above the start block.
function assertTheStartBlockStaysLastBelowTheComments(): void {
    const oldText = "export function getOne(): number {\n    return 1;\n}\n\n// old note\n\nexport function getTwo(): number { return 2; }\n\n// start\nif (import.meta.main) {\n    getTwo();\n}\n";
    const repo = createSplitRepo({ "a.ts": oldText });
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, 6, `${repo}/aPart2.ts`)!;
    const expected = "import { getTwo } from \"./aPart2.ts\";\n\nexport function getOne(): number {\n    return 1;\n}\n\n// old note\n\n// start\nif (import.meta.main) {\n    getTwo();\n}\n";
    assert.equal(texts.get(`${repo}/a.ts`), expected);
    assert.equal(texts.get(`${repo}/aPart2.ts`), "export function getTwo(): number { return 2; }\n");
}

function main(): void {
    test("test_the_start_block_stays_last_below_the_comments", assertTheStartBlockStaysLastBelowTheComments);
    test("test_a_comment_above_the_cut_stays_in_the_old_file", assertACommentAboveTheCutStaysInTheOldFile);
    test("test_a_comment_after_the_last_kept_statement_stays_one_time", assertACommentAfterTheLastKeptStatementStaysOneTime);
    test("test_the_new_file_holds_the_imports_and_the_moved_text", assertTheNewFileHoldsTheImportsAndTheMovedText);
    test("test_the_old_file_loses_the_moved_code_and_the_unused_imports", assertTheOldFileLosesTheMovedCodeAndTheUnusedImports);
    test("test_a_test_file_imports_the_new_path", assertATestFileImportsTheNewPath);
}

if (import.meta.main) {
    main();
}
