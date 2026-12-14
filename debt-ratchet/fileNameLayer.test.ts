#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { getDebtSource, loadReportLog, setUpRepoWithFile } from "./fileNameLayerTestHelpers.ts";

test("test_a_bad_file_name_gives_a_log_with_only_the_file_name_items", () => {
    // a repo with one bad name; both files also have other debt
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const log = loadReportLog(repo);
    // only the bad name is in the log, with one message
    assert.equal(log.isFileNameLayer, true);
    assert.deepEqual(Object.keys(log.files), [filePath]);
    assert.equal(log.details[filePath].eslintMessages.length, 1);
    assert.equal(log.total, 1);
});

test("test_the_skip_flag_gives_the_normal_log_of_a_repo_with_a_bad_file_name", () => {
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const log = loadReportLog(repo, ["--skip-file-names"]);
    // the other checks ran on both files
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[filePath] > 0);
    assert.ok(Object.keys(log.files).length > 1);
});

test("test_the_file_name_layer_changes_no_file", () => {
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    loadReportLog(repo);
    assert.equal(readFileSync(filePath, "utf8"), getDebtSource());
    assert.equal(readFileSync(`${repo}/subject.ts`, "utf8"), getDebtSource());
});

test("test_good_file_names_give_the_normal_log", () => {
    const { repo, filePath } = setUpRepoWithFile("goodName.ts");
    const log = loadReportLog(repo);
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[filePath] > 0);
});

test("test_a_bad_file_name_with_an_inline_disable_comment_is_still_flagged", () => {
    // the comment on line 1 switches the naming rule off for that file
    const { repo, filePath } = setUpRepoWithFile("bad-name.ts");
    const disableComment = "/* eslint-disable check-file/filename-naming-convention -- many files import this name */\n";
    writeFileSync(filePath, disableComment + getDebtSource());
    const log = loadReportLog(repo);
    assert.equal(log.isFileNameLayer, true);
    assert.deepEqual(Object.keys(log.files), [filePath]);
});

test("test_a_change_of_letter_case_that_git_does_not_see_is_not_flagged", () => {
    // git still lists Name.ts after the file on disk is name.ts
    const { repo } = setUpRepoWithFile("Name.ts");
    spawnSync("git", ["add", "Name.ts"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add Name"], { cwd: repo });
    renameSync(`${repo}/Name.ts`, `${repo}/name.ts`);
    const log = loadReportLog(repo);
    assert.equal(log.isFileNameLayer, undefined);
    assert.ok(log.files[`${realpathSync(repo)}/name.ts`] > 0);
});
