import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { computeDebtForFiles } from "./debtComputeBatchPart2.ts";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

test("test_computeDebtForFiles_changes_no_file_when_shouldFix_is_false", () => {
    // a file with a 2-space indent, which the fix run would change
    const filePath = `${setUpRepo("")}/messy.ts`;
    const source = "export function getSize(): number {\n  return 1;\n}\n";
    writeFileSync(filePath, source);
    const [debt] = computeDebtForFiles([filePath], false);
    assert.equal(readFileSync(filePath, "utf8"), source);
    assert.equal(debt?.reformatted, false);
});

test("test_computeDebtForFiles_still_fixes_files_by_default", () => {
    const filePath = `${setUpRepo("")}/messy.ts`;
    writeFileSync(filePath, "export function getSize(): number {\n  return 1;\n}\n");
    const [debt] = computeDebtForFiles([filePath]);
    assert.equal(debt?.reformatted, true);
});
