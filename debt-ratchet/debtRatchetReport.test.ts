// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { realpathSync, rmSync, writeFileSync } from "node:fs";
import { readDebtLog, executeReport, setUpRepo } from "./debtRatchetTestHelpers.ts";

function assertCleanTsFilePrintsNoDebtLine(): void {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    const output = executeReport(repo);
    assert.match(output, /^No style debt found across the repo\.\nDebt log written: /);
    rmSync(readDebtLog(output).logPath);
}
test("report on a repo with a clean .ts file prints the no-debt line", assertCleanTsFilePrintsNoDebtLine);

function assertFlaggedTsFileIsNamedUnderStyleDebtLine(): void {
    const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const output = executeReport(repo);
    assert.match(output, /Style debt exists: 1 flagged line\(s\) across 1 file\(s\)/);
    assert.match(output, /subject\.ts: lines 1 /);
    rmSync(readDebtLog(output).logPath);
}
test("report on a repo with a flagged .ts file names that file under the Style debt line", assertFlaggedTsFileIsNamedUnderStyleDebtLine);

function assertFlaggedCssFileIsNamedUnderStyleDebtLine(): void {
    // Steps: a repo has a clean .ts file and a committed .css file with one !important on line 2.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/style.css`, "a {\n  color: red !important;\n}\n");
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add css"], { cwd: repo });
    // The report names the .css file with its flagged line.
    const output = executeReport(repo);
    assert.match(output, /Style debt exists: 1 flagged line\(s\) across 1 file\(s\)/);
    assert.match(output, /style\.css: lines 2 /);
    rmSync(readDebtLog(output).logPath);
}
test("report on a repo with a flagged .css file names that file under the Style debt line", assertFlaggedCssFileIsNamedUnderStyleDebtLine);

function assertReportWritesRepoDebtLogWithEslintLines(): void {
    // Steps: a repo has a committed subject.ts with one flagged line.
    const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const subjectPath = realpathSync(`${repo}/subject.ts`);
    // The report prints the path of the debt log it wrote.
    const { logPath, log } = readDebtLog(executeReport(repo));
    // The log counts the flagged file, sums the files into the total, and holds the eslint lines.
    assert.ok(log.files[subjectPath] > 0);
    let sum = 0;
    for (const file of Object.keys(log.files))
        sum += log.files[file];
    assert.equal(log.total, sum);
    assert.ok(log.details[subjectPath].eslintLines.length > 0);
    rmSync(logPath);
}
test("test_report_writes_repo_debt_log_with_eslint_lines", assertReportWritesRepoDebtLogWithEslintLines);

function assertReportLogHoldsLineColumnAndMessageOfEachEslintMessage(): void {
    // Steps: a repo has a committed subject.ts with one explicit any on line 1.
    const repo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const subjectPath = realpathSync(`${repo}/subject.ts`);
    const { logPath, log } = readDebtLog(executeReport(repo));
    // The details hold one entry with the place of the any and the text of the rule.
    const messages = log.details[subjectPath].eslintMessages;
    assert.equal(messages.length, 1);
    assert.equal(messages[0].line, 1);
    assert.equal(messages[0].column, 33);
    assert.match(messages[0].message, /any/);
    rmSync(logPath);
}
test("test_report_log_holds_line_column_and_message_of_each_eslint_message", assertReportLogHoldsLineColumnAndMessageOfEachEslintMessage);

function assertReportLogsNewFileThatGitDoesNotTrackYet(): void {
    // Steps: a repo has one committed clean file and a new flagged .ts file that was never git added.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/untracked.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    const untrackedPath = realpathSync(`${repo}/untracked.ts`);
    // The log counts debt for the untracked file.
    const { logPath, log } = readDebtLog(executeReport(repo));
    assert.ok(log.files[untrackedPath] > 0);
    rmSync(logPath);
}
test("test_report_logs_new_file_that_git_does_not_track_yet", assertReportLogsNewFileThatGitDoesNotTrackYet);

function assertReportSkipsFileThatGitignoreLists(): void {
    // Steps: a repo commits only a .gitignore that lists ignored.ts, and ignored.ts has a flagged line.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/.gitignore`, "ignored.ts\n");
    writeFileSync(`${repo}/ignored.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    spawnSync("git", ["add", ".gitignore"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add gitignore"], { cwd: repo });
    const ignoredPath = realpathSync(`${repo}/ignored.ts`);
    // The log has no entry for the ignored file.
    const { logPath, log } = readDebtLog(executeReport(repo));
    assert.equal(log.files[ignoredPath], undefined);
    rmSync(logPath);
}
test("test_report_skips_file_that_gitignore_lists", assertReportSkipsFileThatGitignoreLists);
