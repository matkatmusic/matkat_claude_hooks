#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { realpathSync, rmSync, writeFileSync } from "node:fs";
import { readDebtLog, executeReport, setUpRepo } from "./debtRatchetTestHelpers.ts";
import { readWordLimit } from "../comment-length-limiter/commentText.ts";
import { executeGit } from "./debtRatchetReportScan.ts";

function addSubmoduleToRepo(repo: string): void {
    const subRepo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const add = spawnSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", subRepo, "sub"], { cwd: repo, encoding: "utf8" });
    assert.equal(add.status, 0, add.stderr);
    spawnSync("git", ["commit", "-m", "add submodule"], { cwd: repo });
}

function test_report_scans_tracked_file_inside_submodule(): void {
    // Steps: a main repo has a clean file and a submodule "sub" whose committed subject.ts has one flagged line.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    addSubmoduleToRepo(repo);
    // The report names the flagged file inside the submodule.
    const output = executeReport(repo);
    assert.match(output, /sub\/subject\.ts: lines 1 /);
    rmSync(readDebtLog(output).logPath);
}

function test_report_scans_untracked_file_inside_submodule(): void {
    // Steps: a main repo has a submodule with a clean file and an untracked flagged file.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    addSubmoduleToRepo(repo);
    writeFileSync(`${repo}/sub/untracked.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    // The report names the untracked file inside the submodule.
    const output = executeReport(repo);
    assert.match(output, /sub\/untracked\.ts: lines 1 /);
    rmSync(readDebtLog(output).logPath);
}

function test_report_names_file_over_line_limit(): void {
    // Steps: a repo has a clean 160 line subject.ts and a matching subject.test.ts, so it has no style debt.
    let longSource = "";
    for (let i = 0; i < 40; i++)
        longSource += `export function getValue${i}(): number {\n  const value = ${i};\n  return value;\n}\n`;
    const repo = setUpRepo(longSource);
    // The report names the file in a line that states the 150 line limit.
    const output = executeReport(repo);
    assert.match(output, /Files over the 150-line limit: .*subject\.ts/);
    assert.doesNotMatch(output, /No style debt found/);
    rmSync(readDebtLog(output).logPath);
}

function setUpRepoWithCleanFiles(extraFileCount: number): string {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    for (let i = 0; i < extraFileCount; i++) {
        writeFileSync(`${repo}/extra${i}.ts`, `export function getExtra${i}(): number {\n  return ${i};\n}\n`);
        writeFileSync(`${repo}/extra${i}.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    }
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add extra files"], { cwd: repo });
    return repo;
}

function measureReportMilliseconds(repo: string): number {
    const startTime = Date.now();
    const output = executeReport(repo);
    const elapsed = Date.now() - startTime;
    rmSync(readDebtLog(output).logPath);
    return elapsed;
}

function test_report_time_does_not_grow_with_each_file(): void {
    // Steps: one repo has 1 clean .ts file and its test file.
    const oneFileRepo = setUpRepoWithCleanFiles(0);
    // Another repo has 8 clean .ts files and their test files.
    const eightFileRepo = setUpRepoWithCleanFiles(7);
    // The test times the report on each repo.
    const oneFileMilliseconds = measureReportMilliseconds(oneFileRepo);
    const eightFileMilliseconds = measureReportMilliseconds(eightFileRepo);
    // The 8 file report takes less than 3 times as long as the 1 file report.
    assert.ok(eightFileMilliseconds < oneFileMilliseconds * 3, `1 file: ${oneFileMilliseconds} ms, 8 files: ${eightFileMilliseconds} ms`);
}

function buildMisnamedExportsSource(): string {
    return [
        "export function alpha(): number {\n  return 1;\n}",
        "export const bravo = (): number => 2;",
        "export const charlie = function (): number {\n  return 3;\n};",
        "export async function delta(): Promise<number> {\n  return 4;\n}",
        "export default function echo(): number {\n  return 5;\n}",
        "function foxtrot(): number {\n  return 6;\n}",
        "export { foxtrot };",
        "function golf(): number {\n  return 7;\n}",
        "export const getSeven = golf;",
        "",
    ].join("\n");
}

function test_report_logs_each_exported_function_that_needs_a_new_name(): void {
    // Steps: subject.ts exports misnamed functions in each covered form, and has one that is not exported.
    const repo = setUpRepo(buildMisnamedExportsSource());
    // other.ts exports a misnamed function by default, after its declaration.
    writeFileSync(`${repo}/other.ts`, "function hotel(): number {\n  return 8;\n}\nexport default hotel;\n");
    const subjectPath = realpathSync(`${repo}/subject.ts`);
    const otherPath = realpathSync(`${repo}/other.ts`);
    const { logPath, log } = readDebtLog(executeReport(repo));
    // The log names each exported one with its file. It does not name golf, which is not exported.
    const entries: string[] = [];
    for (const entry of log.exportedFunctionsToRename)
        entries.push(`${entry.path} ${entry.functionName}`);
    const expected: string[] = [`${otherPath} hotel`];
    for (const functionName of ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"])
        expected.push(`${subjectPath} ${functionName}`);
    assert.deepEqual(entries.sort(), expected.sort());
    rmSync(logPath);
}

function test_report_logs_line_of_comment_at_the_word_limit(): void {
    // Steps: a .ts file has a comment at the word limit on line 1, then clean code.
    const longComment = `// ${"word ".repeat(readWordLimit()).trim()}\n`;
    const repo = setUpRepo(`${longComment}export const value = 1;\n`);
    const subjectPath = realpathSync(`${repo}/subject.ts`);
    // The log names line 1 as a long comment line.
    const { logPath, log } = readDebtLog(executeReport(repo));
    assert.deepEqual(log.details[subjectPath].longCommentLines, [1]);
    rmSync(logPath);
}

function test_executeGit_returns_output_larger_than_one_mebibyte(): void {
    // Steps: a git shell alias prints 2000000 characters in a temp repo.
    const repo = setUpRepo("export const value = 1;\n");
    const output = executeGit(["-c", "alias.big=!yes a | head -c 2000000", "big"], repo);
    // The whole text comes back.
    assert.equal(output.length, 2000000);
}

function main(): void {
    test("test_executeGit_returns_output_larger_than_one_mebibyte", test_executeGit_returns_output_larger_than_one_mebibyte);
    test("test_report_scans_tracked_file_inside_submodule", test_report_scans_tracked_file_inside_submodule);
    test("test_report_scans_untracked_file_inside_submodule", test_report_scans_untracked_file_inside_submodule);
    test("test_report_names_file_over_line_limit", test_report_names_file_over_line_limit);
    test("test_report_time_does_not_grow_with_each_file", test_report_time_does_not_grow_with_each_file);
    test("test_report_logs_each_exported_function_that_needs_a_new_name", test_report_logs_each_exported_function_that_needs_a_new_name);
    test("test_report_logs_line_of_comment_at_the_word_limit", test_report_logs_line_of_comment_at_the_word_limit);
}

if (import.meta.main) {
    main();
}
