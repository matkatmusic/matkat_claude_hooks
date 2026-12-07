#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

// "any" is one flagged line, and 2-space indentation is changed by eslint --fix.
const DEBT_SOURCE = "export function getValue(input: any): number {\n  return 1;\n}\n";

function setUpRepoWithFile(name: string): { repo: string; filePath: string } {
    const repo = setUpRepo(DEBT_SOURCE);
    writeFileSync(`${repo}/${name}`, DEBT_SOURCE);
    return { repo, filePath: realpathSync(`${repo}/${name}`) };
}

function runReport(repo: string): any {
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const logPath = run.stdout.match(/^Debt log written: (.+)$/m)![1];
    const log = JSON.parse(readFileSync(logPath, "utf8"));
    rmSync(logPath);
    return log;
}

test("test_a_bad_file_name_gives_a_log_with_only_the_file_name_items", () => {
    // a repo with one bad name; both files also have other debt
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const log = runReport(repo);
    // only the bad name is in the log, with one message
    assert.equal(log.isFileNameLayer, true);
    assert.deepEqual(Object.keys(log.files), [filePath]);
    assert.equal(log.details[filePath].eslintMessages.length, 1);
    assert.equal(log.total, 1);
});

test("test_the_file_name_layer_changes_no_file", () => {
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    runReport(repo);
    assert.equal(readFileSync(filePath, "utf8"), DEBT_SOURCE);
    assert.equal(readFileSync(`${repo}/subject.ts`, "utf8"), DEBT_SOURCE);
});

test("test_good_file_names_give_the_normal_log", () => {
    const { repo, filePath } = setUpRepoWithFile("goodName.ts");
    const log = runReport(repo);
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[filePath] > 0);
});

test("test_a_bad_file_name_with_an_inline_disable_comment_is_still_flagged", () => {
    // the comment on line 1 switches the naming rule off for that file
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const disableComment = "/* eslint-disable check-file/filename-naming-convention -- many files import this name */\n";
    writeFileSync(filePath, disableComment + DEBT_SOURCE);
    const log = runReport(repo);
    assert.equal(log.isFileNameLayer, true);
    assert.deepEqual(Object.keys(log.files), [filePath]);
});

test("test_a_change_of_letter_case_that_git_does_not_see_is_not_flagged", () => {
    // git still lists Name.ts after the file on disk is name.ts
    const { repo } = setUpRepoWithFile("Name.ts");
    spawnSync("git", ["add", "Name.ts"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add Name"], { cwd: repo });
    renameSync(`${repo}/Name.ts`, `${repo}/name.ts`);
    const log = runReport(repo);
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[`${realpathSync(repo)}/name.ts`] > 0);
});
