#!/usr/bin/env bun
// buildSplitTexts gives the new text of each file that a cut changes.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSplitTexts } from "./moveToNewFile.ts";
import { createSplitRepo } from "./splitTestHelper.ts";
import { buildTexts } from "./moveToNewFileTestHelpers.ts";

// The cut is the blank line 6. Each comment stays above the start block.
test("test_the_start_block_stays_last_below_the_comments", () => {
    const oldText = "export function getOne(): number {\n    return 1;\n}\n\n// old note\n\nexport function getTwo(): number { return 2; }\n\n// start\nif (import.meta.main) {\n    getTwo();\n}\n";
    const repo = createSplitRepo({ "a.ts": oldText });
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, 6, `${repo}/aPart2.ts`)!;
    const expected = "import { getTwo } from \"./aPart2.ts\";\n\nexport function getOne(): number {\n    return 1;\n}\n\n// old note\n\n// start\nif (import.meta.main) {\n    getTwo();\n}\n";
    assert.equal(texts.get(`${repo}/a.ts`), expected);
    assert.equal(texts.get(`${repo}/aPart2.ts`), "export function getTwo(): number { return 2; }\n");
});

// The cut is the blank line 8: the comment block above it belongs to the old file.
test("test_a_comment_above_the_cut_stays_in_the_old_file", () => {
    const oldText = "export function getOne(): number {\n    return 1; // note\n}\n\n// function getOld(): number {\n//     return 0;\n// }\n\nexport function getTwo(): number { return 2; }\n";
    const repo = createSplitRepo({ "a.ts": oldText });
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, 8, `${repo}/aPart2.ts`)!;
    assert.equal(texts.get(`${repo}/a.ts`), "export function getOne(): number {\n    return 1; // note\n}\n\n// function getOld(): number {\n//     return 0;\n// }\n");
    assert.equal(texts.get(`${repo}/aPart2.ts`), "export function getTwo(): number { return 2; }\n");
});

// The comment is on the last line of the code that stays.
test("test_a_comment_after_the_last_kept_statement_stays_one_time", () => {
    const oldText = "export const ONE = 1; // first\n\nexport function getTwo(): number { return 2; }\n";
    const repo = createSplitRepo({ "a.ts": oldText });
    const texts = buildSplitTexts(repo, `${repo}/a.ts`, 2, `${repo}/aPart2.ts`)!;
    assert.equal(texts.get(`${repo}/a.ts`), "export const ONE = 1; // first\n");
});

test("test_the_new_file_holds_the_imports_and_the_moved_text", () => {
    const { repo, texts } = buildTexts();
    // the moved text is the old text, with one added export, and no header
    const moved = "// doc of getTwo\nexport function getTwo(): string {\n    return readFileSync(join(\"a\", \"b\"), \"utf8\") + getOne();\n}\n\nexport function getThree(): number { return 3; }\n";
    const imports = `import { readFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { getOne } from "./a.ts";`;
    assert.equal(texts.get(`${repo}/aPart2.ts`), `${imports}\n\n${moved}`);
});

test("test_the_old_file_loses_the_moved_code_and_the_unused_imports", () => {
    const { repo, texts } = buildTexts();
    const expected = "// header of a\nimport { getTwo, getThree } from \"./aPart2.ts\";\n\nexport function getOne(): number {\n    return getTwo().length + getThree();\n}\n";
    assert.equal(texts.get(`${repo}/a.ts`), expected);
});

test("test_a_test_file_imports_the_new_path", () => {
    const { repo, texts } = buildTexts();
    assert.equal(texts.get(`${repo}/b.test.ts`), `import { getThree } from "./aPart2.ts";\ngetThree();\n`);
});
