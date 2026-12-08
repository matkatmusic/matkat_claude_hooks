#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isFirstTurn, findUnreadFiles, findUnnamedFiles, collectReplyText, isReaderEnabled } from "./idleStateCheck.ts";

function buildPromptLine(): string {
    return JSON.stringify({ type: "user", message: { content: "hi" }, timestamp: "2026-10-16T11:42:00.000Z" });
}

function buildToolUseLine(name: string, input: object): string {
    return JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", name, input }] } });
}

function writeDispatcherDir(readerEnabled: boolean): string {
    const dir = mkdtempSync(`${tmpdir()}/idle-state-dispatcher-`);
    const dispatch = { enablements: { idleStateReader: { UserPromptSubmit: readerEnabled } }, values: {} };
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify(dispatch));
    return dir;
}

function test_assert_one_prompt_is_the_first_turn(): void {
    assert.equal(isFirstTurn(buildPromptLine()), true);
}

function test_assert_two_prompts_are_not_the_first_turn(): void {
    assert.equal(isFirstTurn([buildPromptLine(), buildPromptLine()].join("\n")), false);
}

function test_assert_only_a_Read_of_the_file_counts_as_read(): void {
    const files = ["/p/.idleState/2026-10-16-1142-aaaa1111.json", "/p/.idleState/2026-10-16-1143-bbbb2222.json", "/p/.idleState/2026-10-16-1144-cccc3333.json"];
    const transcript = [
        buildPromptLine(),
        buildToolUseLine("Bash", { command: "cat /p/.idleState/2026-10-16-1142-aaaa1111.json" }),
        buildToolUseLine("Read", { file_path: files[1] }),
    ].join("\n");
    assert.deepEqual(findUnreadFiles(files, transcript), [files[0], files[2]]);
}

function test_assert_an_ls_that_names_the_file_does_not_count_as_read(): void {
    const files = ["/x/.idleState/2026-10-16-1142-25903e44.json"];
    const transcript = [
        buildPromptLine(),
        buildToolUseLine("Bash", { command: "ls /x/.idleState/2026-10-16-1142-25903e44.json" }),
    ].join("\n");
    assert.deepEqual(findUnreadFiles(files, transcript), files);
}

function test_assert_a_Read_of_a_different_file_does_not_count_as_read(): void {
    const files = ["/x/.idleState/2026-10-16-1142-25903e44.json"];
    const transcript = [
        buildPromptLine(),
        buildToolUseLine("Read", { file_path: "/x/other.json" }),
    ].join("\n");
    assert.deepEqual(findUnreadFiles(files, transcript), files);
}

function test_assert_a_file_name_in_a_user_prompt_does_not_count_as_read(): void {
    const files = ["/p/.idleState/2026-10-16-1142-aaaa1111.json"];
    const transcript = JSON.stringify({ type: "user", message: { content: "2026-10-16-1142-aaaa1111.json" } });
    assert.deepEqual(findUnreadFiles(files, transcript), files);
}

function test_assert_a_file_counts_as_named_when_its_name_without_json_is_in_the_reply(): void {
    const files = ["/p/.idleState/2026-10-16-1142-aaaa1111.json", "/p/.idleState/2026-10-16-1143-bbbb2222.json"];
    assert.deepEqual(findUnnamedFiles(files, "I read 2026-10-16-1142-aaaa1111 and it says hello"), [files[1]]);
}

function test_assert_a_file_named_in_an_earlier_reply_counts_as_named(): void {
    const files = ["/p/.idleState/2026-10-16-1142-aaaa1111.json"];
    const transcript = [
        buildPromptLine(),
        JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Recent work is in 2026-10-16-1142-aaaa1111" }] } }),
        buildToolUseLine("Bash", { command: "ls" }),
        JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Done." }] } }),
    ].join("\n");
    assert.deepEqual(findUnnamedFiles(files, collectReplyText(transcript)), []);
}

function test_assert_a_Read_inside_an_api_request_blob_assistant_line_counts_as_read(): void {
    const files = ["/x/.idleState/a.json"];
    const blobLine = JSON.stringify({
        type: "api-request-blob",
        hash: "h",
        sessionId: "s",
        message: { role: "assistant", content: [{ type: "tool_use", name: "Read", input: { file_path: "/x/.idleState/a.json" } }, { type: "text", text: "a" }] },
    });
    assert.deepEqual(findUnreadFiles(files, [buildPromptLine(), blobLine].join("\n")), []);
}

function test_assert_text_inside_an_api_request_blob_assistant_line_is_collected_as_reply_text(): void {
    const blobLine = JSON.stringify({
        type: "api-request-blob",
        hash: "h",
        sessionId: "s",
        message: { role: "assistant", content: [{ type: "text", text: "Recent work is in 2026-10-16-1142-aaaa1111" }] },
    });
    assert.equal(collectReplyText([buildPromptLine(), blobLine].join("\n")).includes("2026-10-16-1142-aaaa1111"), true);
}

function test_assert_the_reader_counts_as_enabled_when_dispatch_json_enables_it(): void {
    assert.equal(isReaderEnabled(writeDispatcherDir(true)), true);
}

function test_assert_the_reader_does_not_count_as_enabled_when_dispatch_json_disables_it(): void {
    assert.equal(isReaderEnabled(writeDispatcherDir(false)), false);
}

function main(): void {
    test("one prompt is the first turn", test_assert_one_prompt_is_the_first_turn);
    test("two prompts are not the first turn", test_assert_two_prompts_are_not_the_first_turn);
    test("only a Read of the file counts as read", test_assert_only_a_Read_of_the_file_counts_as_read);
    test("an ls that names the file does not count as read", test_assert_an_ls_that_names_the_file_does_not_count_as_read);
    test("a Read of a different file does not count as read", test_assert_a_Read_of_a_different_file_does_not_count_as_read);
    test("a file name in a user prompt does not count as read", test_assert_a_file_name_in_a_user_prompt_does_not_count_as_read);
    test("a file counts as named when its name without .json is in the reply", test_assert_a_file_counts_as_named_when_its_name_without_json_is_in_the_reply);
    test("a file named in an earlier reply counts as named", test_assert_a_file_named_in_an_earlier_reply_counts_as_named);
    test("a Read inside an api-request-blob assistant line counts as read", test_assert_a_Read_inside_an_api_request_blob_assistant_line_counts_as_read);
    test("text inside an api-request-blob assistant line is collected as reply text", test_assert_text_inside_an_api_request_blob_assistant_line_is_collected_as_reply_text);
    test("the reader counts as enabled when dispatch.json enables it", test_assert_the_reader_counts_as_enabled_when_dispatch_json_enables_it);
    test("the reader does not count as enabled when dispatch.json disables it", test_assert_the_reader_does_not_count_as_enabled_when_dispatch_json_disables_it);
}

if (import.meta.main) {
    main();
}
