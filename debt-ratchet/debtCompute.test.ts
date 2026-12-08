// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";
import { computeDebt, buildLedger, isLongFileWithEnoughDebt } from "./debtCompute.ts";

function assertLongFileCheckFlagsFileOverLimitWithDebtAtMinimum(): void {
    assert.equal(isLongFileWithEnoughDebt(151, 10, 150, 10), true);
}
test("test_long_file_check_flags_file_over_limit_with_debt_at_minimum", assertLongFileCheckFlagsFileOverLimitWithDebtAtMinimum);

function assertLongFileCheckSkipsFileOverLimitWithDebtBelowMinimum(): void {
    assert.equal(isLongFileWithEnoughDebt(151, 9, 150, 10), false);
}
test("test_long_file_check_skips_file_over_limit_with_debt_below_minimum", assertLongFileCheckSkipsFileOverLimitWithDebtBelowMinimum);

function assertLongFileCheckFlagsFileOverLimitWithZeroDebtWhenMinimumIsZero(): void {
    assert.equal(isLongFileWithEnoughDebt(151, 0, 150, 0), true);
}
test("test_long_file_check_flags_file_over_limit_with_zero_debt_when_minimum_is_0", assertLongFileCheckFlagsFileOverLimitWithZeroDebtWhenMinimumIsZero);

function assertBuildLedgerSumsFileCountsIntoTotal(): void {
    const ledger = buildLedger({ "/a.ts": 2, "/b.ts": 3 });
    assert.deepEqual(ledger, { files: { "/a.ts": 2, "/b.ts": 3 }, total: 5 });
}
test("test_buildLedger_sums_file_counts_into_total", assertBuildLedgerSumsFileCountsIntoTotal);

function assertComputeDebtWithoutEslintConfigReturnsNumericCount(): void {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-noconfig-`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    writeFileSync(`${dir}/subject.ts`, "export function getNums() { return [1, 2, 3].map((n) => n + 1); }\n");
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    const debt = computeDebt(`${dir}/subject.ts`);
    assert.equal(typeof debt?.current, "number");
}
test("computeDebt on a repo with no eslint.config.js and no node_modules returns a numeric count", assertComputeDebtWithoutEslintConfigReturnsNumericCount);

function assertComputeDebtOutsideDotfilesIsNotIgnoredByEslintBasePath(): void {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-basepath-`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    writeFileSync(`${dir}/subject.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    writeFileSync(`${dir}/subject.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    const debt = computeDebt(`${dir}/subject.ts`);
    assert.equal(debt?.current, 1);
    assert.deepEqual(debt?.lines, [1]);
}
test("computeDebt outside dotfiles is not ignored by the eslint base path: real findings", assertComputeDebtOutsideDotfilesIsNotIgnoredByEslintBasePath);

function assertComputeDebtDoesNotCountIgnoredFileWarningForTestTsFile(): void {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    const debt = computeDebt(`${repo}/subject.test.ts`);
    assert.deepEqual(debt?.lines, []);
}
test("computeDebt does not count eslint's ignored-file warning for a .test.ts file", assertComputeDebtDoesNotCountIgnoredFileWarningForTestTsFile);

function assertComputeDebtAcceptsTheFunctionNameMain(): void {
    // Steps: a repo has a function with the name main. Compute debt: no line is flagged.
    const repo = setUpRepo("function main(): void {\n    process.exit(0);\n}\n\nif (import.meta.main) {\n    main();\n}\n");
    const debt = computeDebt(`${repo}/subject.ts`);
    assert.deepEqual(debt?.lines, []);
}
test("test_computeDebt_accepts_the_function_name_main", assertComputeDebtAcceptsTheFunctionNameMain);

function assertComputeDebtCountsEslintLinesInTestTsFile(): void {
    // Steps: a repo has a subject.test.ts file with one flagged line. Compute debt: lines is not empty.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/subject.test.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    const debt = computeDebt(`${repo}/subject.test.ts`);
    assert.ok((debt?.lines.length ?? 0) >= 1);
}
test("test_computeDebt_counts_eslint_lines_in_test_ts_file", assertComputeDebtCountsEslintLinesInTestTsFile);

function assertComputeDebtMarksTestTsFileAsNotMissingTest(): void {
    // Steps: a repo has a subject.test.ts file. Compute debt for that file: missingTest is false.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    assert.equal(computeDebt(`${repo}/subject.test.ts`)?.missingTest, false);
}
test("test_computeDebt_marks_test_ts_file_as_not_missing_test", assertComputeDebtMarksTestTsFileAsNotMissingTest);

function assertComputeDebtMarksSpecTsFileAsNotMissingTest(): void {
    // Steps: a repo has a subject.spec.ts file. Compute debt for that file: missingTest is false.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/subject.spec.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    assert.equal(computeDebt(`${repo}/subject.spec.ts`)?.missingTest, false);
}
test("test_computeDebt_marks_spec_ts_file_as_not_missing_test", assertComputeDebtMarksSpecTsFileAsNotMissingTest);

function assertSourceFileWithNoTestFileIsFlaggedMissingTest(): void {
    // Steps: a repo has a source file and no test file. Compute debt: missingTest is true.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    rmSync(`${repo}/subject.test.ts`);
    const withoutTest = computeDebt(`${repo}/subject.ts`);
    assert.equal(withoutTest?.missingTest, true);
    // Add subject.test.ts next to it. Compute debt: missingTest is false and the debt is 1 lower.
    writeFileSync(`${repo}/subject.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    const withTest = computeDebt(`${repo}/subject.ts`);
    assert.equal(withTest?.missingTest, false);
    assert.equal(withTest?.current, (withoutTest?.current ?? 0) - 1);
}
test("a source file with no test file is flagged missingTest and costs 1 more debt point", assertSourceFileWithNoTestFileIsFlaggedMissingTest);

function assertSourceFileWithSpecTsFileIsNotFlaggedMissingTest(): void {
    // Steps: a repo has a source file and a subject.spec.ts file next to it, and no .test.ts file.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    rmSync(`${repo}/subject.test.ts`);
    writeFileSync(`${repo}/subject.spec.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    // Compute debt: missingTest is false.
    assert.equal(computeDebt(`${repo}/subject.ts`)?.missingTest, false);
}
test("a source file with a .spec.ts file next to it is not flagged missingTest", assertSourceFileWithSpecTsFileIsNotFlaggedMissingTest);

function assertTestsFolderTestTsFileCountsAsTheTestFile(): void {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    rmSync(`${repo}/subject.test.ts`);
    mkdirSync(`${repo}/tests`);
    writeFileSync(`${repo}/tests/subject.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    assert.equal(computeDebt(`${repo}/subject.ts`)?.missingTest, false);
}
test("a tests/<name>.test.ts file at the repo root counts as the test file", assertTestsFolderTestTsFileCountsAsTheTestFile);

function assertTestsFolderTestDashTsFileCountsAsTheTestFile(): void {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    rmSync(`${repo}/subject.test.ts`);
    mkdirSync(`${repo}/tests`);
    writeFileSync(`${repo}/tests/test-subject.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    assert.equal(computeDebt(`${repo}/subject.ts`)?.missingTest, false);
}
test("a tests/test-<name>.ts file at the repo root counts as the test file", assertTestsFolderTestDashTsFileCountsAsTheTestFile);

function assertDeclarationFileIsNeverFlaggedMissingTest(): void {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/types.d.ts`, "export type Value = number;\n");
    assert.equal(computeDebt(`${repo}/types.d.ts`)?.missingTest, false);
}
test("a .d.ts file is never flagged missingTest", assertDeclarationFileIsNeverFlaggedMissingTest);
