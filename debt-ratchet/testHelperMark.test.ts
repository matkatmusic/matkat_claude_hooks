import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { computeDebt } from "./debtCompute.ts";
import { computeDebtForFiles } from "./debtComputeBatchPart2.ts";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

test("test_marked_helper_file_needs_no_test_file", () => {
    const filePath = `${setUpRepo("")}/helpers.ts`;
    writeFileSync(filePath, "// test-helpers\nexport function getSize(): number {\n    return 1;\n}\n");
    assert.equal(computeDebt(filePath)?.missingTest, false);
});

test("test_marked_helper_file_needs_no_test_file_in_the_batch_run", () => {
    const filePath = `${setUpRepo("")}/helpers.ts`;
    writeFileSync(filePath, "// test-helpers\nexport function getSize(): number {\n    return 1;\n}\n");
    assert.equal(computeDebtForFiles([filePath])[0]?.missingTest, false);
});

test("test_unmarked_file_still_needs_a_test_file", () => {
    const filePath = `${setUpRepo("")}/helpers.ts`;
    writeFileSync(filePath, "export function getSize(): number {\n    return 1;\n}\n");
    assert.equal(computeDebt(filePath)?.missingTest, true);
});

test("test_mark_below_the_first_line_does_not_count", () => {
    const filePath = `${setUpRepo("")}/helpers.ts`;
    writeFileSync(filePath, "export function getSize(): number {\n    return 1;\n}\n// test-helpers\n");
    assert.equal(computeDebt(filePath)?.missingTest, true);
});
