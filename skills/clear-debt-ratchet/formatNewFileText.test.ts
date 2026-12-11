#!/usr/bin/env bun
// formatNewFileText joins the imports of the TypeScript action and the moved text.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createSource, formatNewFileText } from "./formatNewFileText.ts";

function assertTheMovedTextStaysAndGetsTheNeededExport(): void {
    // the cut is below the first function
    const oldText = "function getOne(): number {\n    return 1;\n}\n\n// doc\nfunction getTwo(): number {\n    return 2;\n}\n";
    const actionText = "import { join } from \"node:path\";\nexport function getTwo(): number { return 2; }\n";
    const text = formatNewFileText(createSource("/repo/a.ts", oldText), oldText.indexOf("\n// doc"), createSource("/repo/aPart2.ts", actionText));
    // the comment and the layout are the old ones, and the export word is added
    assert.equal(text, "import { join } from \"node:path\";\n\n// doc\nexport function getTwo(): number {\n    return 2;\n}\n");
}

function assertANewFileWithNoImportStartsWithTheMovedText(): void {
    const oldText = "let first = 1;\n\nexport const second = 2;\n";
    const text = formatNewFileText(createSource("/repo/a.ts", oldText), 15, createSource("/repo/aPart2.ts", "export const second = 2;\n"));
    assert.equal(text, "export const second = 2;\n");
}

function main(): void {
    test("test_the_moved_text_stays_and_gets_the_needed_export", assertTheMovedTextStaysAndGetsTheNeededExport);
    test("test_a_new_file_with_no_import_starts_with_the_moved_text", assertANewFileWithNoImportStartsWithTheMovedText);
}

if (import.meta.main) {
    main();
}
