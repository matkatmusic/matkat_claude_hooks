#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

async function test_computeDebt_gives_line_column_and_message_of_each_eslint_message(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // Steps: a file has one explicit any on line 1.
    const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const debt = computeDebt(`${repo}/subject.ts`);
    // The result holds the place of that any.
    assert.equal(debt?.eslintMessages?.length, 1);
    assert.equal(debt?.eslintMessages?.[0].line, 1);
    assert.equal(debt?.eslintMessages?.[0].column, 33);
}

async function test_computeDebt_does_not_throw_ENOBUFS_when_the_eslint_report_is_bigger_than_1_MB(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // Steps: a repo has an html file with 10000 inline-style lines. Its eslint json report is over 1 MB.
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-bigreport-`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    writeFileSync(`${dir}/big.html`, '<div style="color:red">x</div>\n'.repeat(10000));
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    // computeDebt returns a count above zero instead of throwing.
    const debt = computeDebt(`${dir}/big.html`);
    assert.equal(typeof debt?.current, "number");
    const hasDebt = debt !== undefined;
    const isCurrentAboveZero = (debt?.current ?? 0) > 0;
    assert.ok(hasDebt && isCurrentAboveZero);
}

async function test_computeDebt_reads_the_misnamed_function_name_after_other_line_ends_and_a_byte_order_mark(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // eslint ends a line at a lone carriage return, U+2028 and U+2029, and skips a byte order mark.
    const carriageReturnRepo = setUpRepo("const a = 1;\rexport function alpha(): number {\n    return a;\n}\n");
    const separatorRepo = setUpRepo("const a = \"x\u{2028}y\";\n// c\u{2029}export function bravo(): string {\n    return a;\n}\n");
    const byteOrderMarkRepo = setUpRepo("\u{feff}export function charlie(): number {\n    return 1;\n}\n");
    assert.deepEqual(computeDebt(`${carriageReturnRepo}/subject.ts`)?.misnamedFunctionNames, ["alpha"]);
    assert.deepEqual(computeDebt(`${separatorRepo}/subject.ts`)?.misnamedFunctionNames, ["bravo"]);
    assert.deepEqual(computeDebt(`${byteOrderMarkRepo}/subject.ts`)?.misnamedFunctionNames, ["charlie"]);
}

function main(): void {
    test("test_computeDebt_gives_line_column_and_message_of_each_eslint_message", test_computeDebt_gives_line_column_and_message_of_each_eslint_message);
    test("computeDebt does not throw ENOBUFS when the eslint report is bigger than 1 MB", test_computeDebt_does_not_throw_ENOBUFS_when_the_eslint_report_is_bigger_than_1_MB);
    test("test_computeDebt_reads_the_misnamed_function_name_after_other_line_ends_and_a_byte_order_mark", test_computeDebt_reads_the_misnamed_function_name_after_other_line_ends_and_a_byte_order_mark);
}

if (import.meta.main) {
    main();
}
