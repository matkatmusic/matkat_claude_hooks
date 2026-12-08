#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

interface DebtLogDetail {
    eslintMessages: unknown[];
}

interface DebtLog {
    isFileNameLayer?: boolean;
    files: Record<string, number>;
    details: Record<string, DebtLogDetail>;
    total: number;
}

// "any" is one flagged line, and 2-space indentation is changed by eslint --fix.
function getDebtSource(): string {
    return "export function getValue(input: any): number {\n  return 1;\n}\n";
}

function setUpRepoWithFile(name: string): { repo: string; filePath: string } {
    const repo = setUpRepo(getDebtSource());
    writeFileSync(`${repo}/${name}`, getDebtSource());
    return { repo, filePath: realpathSync(`${repo}/${name}`) };
}

function loadReportLog(repo: string): DebtLog {
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const logPath = run.stdout.match(/^Debt log written: (.+)$/m)![1];
    const log = JSON.parse(readFileSync(logPath, "utf8"));
    rmSync(logPath);
    return log;
}

function test_assert_a_bad_file_name_gives_a_log_with_only_the_file_name_items(): void {
    // a repo with one bad name; both files also have other debt
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const log = loadReportLog(repo);
    // only the bad name is in the log, with one message
    assert.equal(log.isFileNameLayer, true);
    assert.deepEqual(Object.keys(log.files), [filePath]);
    assert.equal(log.details[filePath].eslintMessages.length, 1);
    assert.equal(log.total, 1);
}

function test_assert_the_file_name_layer_changes_no_file(): void {
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    loadReportLog(repo);
    assert.equal(readFileSync(filePath, "utf8"), getDebtSource());
    assert.equal(readFileSync(`${repo}/subject.ts`, "utf8"), getDebtSource());
}

function test_assert_good_file_names_give_the_normal_log(): void {
    const { repo, filePath } = setUpRepoWithFile("goodName.ts");
    const log = loadReportLog(repo);
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[filePath] > 0);
}

function test_assert_a_bad_file_name_with_an_inline_disable_comment_is_still_flagged(): void {
    // the comment on line 1 switches the naming rule off for that file
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const disableComment = "/* eslint-disable check-file/filename-naming-convention -- many files import this name */\n";
    writeFileSync(filePath, disableComment + getDebtSource());
    const log = loadReportLog(repo);
    assert.equal(log.isFileNameLayer, true);
    assert.deepEqual(Object.keys(log.files), [filePath]);
}

function test_assert_a_change_of_letter_case_that_git_does_not_see_is_not_flagged(): void {
    // git still lists Name.ts after the file on disk is name.ts
    const { repo } = setUpRepoWithFile("Name.ts");
    spawnSync("git", ["add", "Name.ts"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add Name"], { cwd: repo });
    renameSync(`${repo}/Name.ts`, `${repo}/name.ts`);
    const log = loadReportLog(repo);
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[`${realpathSync(repo)}/name.ts`] > 0);
}

function main(): void {
    test("test_a_bad_file_name_gives_a_log_with_only_the_file_name_items", test_assert_a_bad_file_name_gives_a_log_with_only_the_file_name_items);
    test("test_the_file_name_layer_changes_no_file", test_assert_the_file_name_layer_changes_no_file);
    test("test_good_file_names_give_the_normal_log", test_assert_good_file_names_give_the_normal_log);
    test("test_a_bad_file_name_with_an_inline_disable_comment_is_still_flagged", test_assert_a_bad_file_name_with_an_inline_disable_comment_is_still_flagged);
    test("test_a_change_of_letter_case_that_git_does_not_see_is_not_flagged", test_assert_a_change_of_letter_case_that_git_does_not_see_is_not_flagged);
}

if (import.meta.main) {
    main();
}
