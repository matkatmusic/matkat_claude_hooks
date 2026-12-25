#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildNameThenLongFunctionSource, createRepoWithBadFile, executeOrderReport, readBadFileLog, readFoundLogMessages } from "./debtOrderTestHelpers.ts";

test("test_the_default_order_logs_only_the_bad_file_name", () => {
    const log = readBadFileLog(createRepoWithBadFile(buildNameThenLongFunctionSource()), []);
    assert.equal(log.isFileNameLayer, true);
    assert.equal(log.messages.length, 1);
});

test("test_all_debt_logs_every_line_sorted_long_function_first_file_name_last", () => {
    const log = readBadFileLog(createRepoWithBadFile(buildNameThenLongFunctionSource()), ["--debt-order=allDebt"]);
    assert.equal(log.isFileNameLayer, undefined);
    assert.match(log.messages[0], /has too many lines/);
    assert.match(log.messages[1], /^Function names need a verb/);
    assert.match(log.messages.at(-1)!, /^The filename "/);
});

test("test_all_debt_lists_a_bad_name_one_time_when_a_disable_comment_hides_it", () => {
    const repo = createRepoWithBadFile("/* eslint-disable */\nexport function getOne(): number {\n    return 1;\n}\n");
    const log = readBadFileLog(repo, ["--debt-order=allDebt"]);
    const fileNameMessages: string[] = [];
    for (const message of log.messages) {
        if (message.startsWith("The filename "))
            fileNameMessages.push(message);
    }
    assert.equal(fileNameMessages.length, 1);
});

test("test_all_debt_keeps_one_line_for_a_file_that_does_not_parse", () => {
    const log = readBadFileLog(createRepoWithBadFile("export function (\n"), ["--debt-order=allDebt"]);
    assert.equal(log.messages.length, 1);
    assert.match(log.messages[0], /^Parsing error: /);
});

test("test_an_unknown_debt_order_throws", () => {
    const run = executeOrderReport(createRepoWithBadFile(""), ["--debt-order=nope"]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /debt order/);
});

test("test_findDebtLog_passes_the_debt_order_with_and_without_fix", () => {
    const repo = createRepoWithBadFile(buildNameThenLongFunctionSource());
    assert.match(readFoundLogMessages(repo, ["--debt-order=allDebt"]), /has too many lines/);
    assert.match(readFoundLogMessages(repo, ["fix", "--debt-order=allDebt"]), /has too many lines/);
});
