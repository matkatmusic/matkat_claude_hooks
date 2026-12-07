#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";
import { readWordLimit } from "../comment-length-limiter/reflowComments.ts";

function runReport(repo: string): string {
  const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout.trim();
}

test("report on a repo with a clean .ts file prints the no-debt line", () => {
  const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
  const output = runReport(repo);
  assert.match(output, /^No style debt found across the repo\.\nDebt log written: /);
  rmSync(readDebtLog(output).logPath);
});

test("report on a repo with a flagged .ts file names that file under the Style debt line", () => {
  const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
  const output = runReport(repo);
  assert.match(output, /Style debt exists: 1 flagged line\(s\) across 1 file\(s\)/);
  assert.match(output, /subject\.ts: lines 1 /);
  rmSync(readDebtLog(output).logPath);
});

test("report on a repo with a flagged .css file names that file under the Style debt line", () => {
  // Steps: a repo has a clean .ts file and a committed .css file with one !important on line 2.
  const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
  writeFileSync(`${repo}/style.css`, "a {\n  color: red !important;\n}\n");
  spawnSync("git", ["add", "-A"], { cwd: repo });
  spawnSync("git", ["commit", "-m", "add css"], { cwd: repo });
  // The report names the .css file with its flagged line.
  const output = runReport(repo);
  assert.match(output, /Style debt exists: 1 flagged line\(s\) across 1 file\(s\)/);
  assert.match(output, /style\.css: lines 2 /);
  rmSync(readDebtLog(output).logPath);
});

function readDebtLog(output: string): { logPath: string; log: any } {
  const match = output.match(/^Debt log written: (.+)$/m);
  assert.ok(match, `no "Debt log written:" line in output: ${output}`);
  const logPath = match[1];
  assert.ok(existsSync(logPath));
  const log = JSON.parse(readFileSync(logPath, "utf8"));
  return { logPath, log };
}

test("test_report_writes_repo_debt_log_with_eslint_lines", () => {
  // Steps: a repo has a committed subject.ts with one flagged line.
  const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
  const subjectPath = realpathSync(`${repo}/subject.ts`);
  // The report prints the path of the debt log it wrote.
  const { logPath, log } = readDebtLog(runReport(repo));
  // The log counts debt for the flagged file, the total is the sum of the files, and the details hold the eslint lines.
  assert.ok(log.files[subjectPath] > 0);
  let sum = 0;
  for (const file of Object.keys(log.files))
    sum += log.files[file];
  assert.equal(log.total, sum);
  assert.ok(log.details[subjectPath].eslintLines.length > 0);
  rmSync(logPath);
});

test("test_report_log_holds_line_column_and_message_of_each_eslint_message", () => {
    // Steps: a repo has a committed subject.ts with one explicit any on line 1.
    const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const subjectPath = realpathSync(`${repo}/subject.ts`);
    const { logPath, log } = readDebtLog(runReport(repo));
    // The details hold one entry with the place of the any and the text of the rule.
    const messages = log.details[subjectPath].eslintMessages;
    assert.equal(messages.length, 1);
    assert.equal(messages[0].line, 1);
    assert.equal(messages[0].column, 33);
    assert.match(messages[0].message, /any/);
    rmSync(logPath);
});

test("test_report_logs_new_file_that_git_does_not_track_yet", () => {
  // Steps: a repo has one committed clean file and a new flagged .ts file that was never git added.
  const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
  writeFileSync(`${repo}/untracked.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
  const untrackedPath = realpathSync(`${repo}/untracked.ts`);
  // The log counts debt for the untracked file.
  const { logPath, log } = readDebtLog(runReport(repo));
  assert.ok(log.files[untrackedPath] > 0);
  rmSync(logPath);
});

test("test_report_skips_file_that_gitignore_lists", () => {
  // Steps: a repo commits only a .gitignore that lists ignored.ts, and ignored.ts has a flagged line.
  const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
  writeFileSync(`${repo}/.gitignore`, "ignored.ts\n");
  writeFileSync(`${repo}/ignored.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
  spawnSync("git", ["add", ".gitignore"], { cwd: repo });
  spawnSync("git", ["commit", "-m", "add gitignore"], { cwd: repo });
  const ignoredPath = realpathSync(`${repo}/ignored.ts`);
  // The log has no entry for the ignored file.
  const { logPath, log } = readDebtLog(runReport(repo));
  assert.equal(log.files[ignoredPath], undefined);
  rmSync(logPath);
});

function addSubmoduleToRepo(repo: string): void {
  const subRepo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
  const add = spawnSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", subRepo, "sub"], { cwd: repo, encoding: "utf8" });
  assert.equal(add.status, 0, add.stderr);
  spawnSync("git", ["commit", "-m", "add submodule"], { cwd: repo });
}

test("test_report_scans_tracked_file_inside_submodule", () => {
  // Steps: a main repo has a clean file and a submodule "sub" whose committed subject.ts has one flagged line.
  const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
  addSubmoduleToRepo(repo);
  // The report names the flagged file inside the submodule.
  const output = runReport(repo);
  assert.match(output, /sub\/subject\.ts: lines 1 /);
  rmSync(readDebtLog(output).logPath);
});

test("test_report_scans_untracked_file_inside_submodule", () => {
  // Steps: a main repo has a submodule "sub" with a clean file, and a new flagged file that git does not track yet.
  const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
  addSubmoduleToRepo(repo);
  writeFileSync(`${repo}/sub/untracked.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
  // The report names the untracked file inside the submodule.
  const output = runReport(repo);
  assert.match(output, /sub\/untracked\.ts: lines 1 /);
  rmSync(readDebtLog(output).logPath);
});

test("test_report_names_file_over_line_limit", () => {
  // Steps: a repo has a clean 160 line subject.ts and a matching subject.test.ts, so it has no style debt.
  let longSource = "";
  for (let i = 0; i < 40; i++)
    longSource += `export function getValue${i}(): number {\n  const value = ${i};\n  return value;\n}\n`;
  const repo = setUpRepo(longSource);
  // The report names the file in a line that states the 150 line limit.
  const output = runReport(repo);
  assert.match(output, /Files over the 150-line limit: .*subject\.ts/);
  assert.doesNotMatch(output, /No style debt found/);
  rmSync(readDebtLog(output).logPath);
});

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
  const output = runReport(repo);
  const elapsed = Date.now() - startTime;
  rmSync(readDebtLog(output).logPath);
  return elapsed;
}

test("test_report_time_does_not_grow_with_each_file", () => {
  // Steps: one repo has 1 clean .ts file and its test file.
  const oneFileRepo = setUpRepoWithCleanFiles(0);
  // Another repo has 8 clean .ts files and their test files.
  const eightFileRepo = setUpRepoWithCleanFiles(7);
  // The test times the report on each repo.
  const oneFileMilliseconds = measureReportMilliseconds(oneFileRepo);
  const eightFileMilliseconds = measureReportMilliseconds(eightFileRepo);
  // The 8 file report takes less than 3 times as long as the 1 file report.
  assert.ok(eightFileMilliseconds < oneFileMilliseconds * 3, `1 file: ${oneFileMilliseconds} ms, 8 files: ${eightFileMilliseconds} ms`);
});

test("test_report_logs_each_exported_function_that_needs_a_new_name", () => {
  // Steps: subject.ts exports misnamed functions in each covered form, and has one that is not exported.
  const source = [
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
  const repo = setUpRepo(source);
  // other.ts exports a misnamed function by default, after its declaration.
  writeFileSync(`${repo}/other.ts`, "function hotel(): number {\n  return 8;\n}\nexport default hotel;\n");
  const subjectPath = realpathSync(`${repo}/subject.ts`);
  const otherPath = realpathSync(`${repo}/other.ts`);
  const { logPath, log } = readDebtLog(runReport(repo));
  // The log names each exported one with its file. It does not name golf, which is not exported.
  const entries: string[] = [];
  for (const entry of log.exportedFunctionsToRename)
    entries.push(`${entry.path} ${entry.functionName}`);
  const expected: string[] = [`${otherPath} hotel`];
  for (const functionName of ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"])
    expected.push(`${subjectPath} ${functionName}`);
  assert.deepEqual(entries.sort(), expected.sort());
  rmSync(logPath);
});

// test("test_report_logs_line_of_comment_with_20_or_more_words", () => {
test("test_report_logs_line_of_comment_at_the_word_limit", () => {
  // Steps: a repo has a .ts file with a comment at the word limit on line 1 and clean code after it.
  // const longComment = `// ${"word ".repeat(25).trim()}\n`;
  const longComment = `// ${"word ".repeat(readWordLimit()).trim()}\n`;
  const repo = setUpRepo(`${longComment}export const value = 1;\n`);
  const subjectPath = realpathSync(`${repo}/subject.ts`);
  // The log names line 1 as a long comment line.
  const { logPath, log } = readDebtLog(runReport(repo));
  assert.deepEqual(log.details[subjectPath].longCommentLines, [1]);
  rmSync(logPath);
});
