import { test } from "node:test";
import assert from "node:assert/strict";
import { symlinkSync } from "node:fs";
import { appendEditToChat, appendToolCall, assertBlocksWithCommit, createCommit, executeHook, findTopLevelFolder, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";
import { assertHandCommitOfAFileTheChatChangedIsKept, assertOwnCommitIsFoundInTheResultForm } from "./readChatWorkTestHelpers.ts";

test("test_own_commit_is_found_in_the_result_form: rtk ok line", () => {
    assertOwnCommitIsFoundInTheResultForm("rtk ok line");
});

test("test_own_commit_is_found_in_the_result_form: quiet commit then log", () => {
    assertOwnCommitIsFoundInTheResultForm("quiet commit then log");
});

test("test_own_commit_is_found_in_the_result_form: git with a folder flag", () => {
    assertOwnCommitIsFoundInTheResultForm("git with a folder flag");
});

test("test_own_commit_is_found_in_the_result_form: ctx_execute shell", () => {
    assertOwnCommitIsFoundInTheResultForm("ctx_execute shell");
});

test("test_hash_shown_by_a_command_that_does_not_commit_is_ignored", () => {
    // Scenario: the chat only reads the log.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommit(fixture.repo, "second.txt");
    appendToolCall(fixture.transcriptPath, { name: "Bash", input: { command: "git log --oneline -- commit.txt" }, result: `${commitHash} work` });
    assert.equal(executeHook(fixture), "");
});

test("test_commit_text_in_ctx_execute_code_of_another_language_is_ignored", () => {
    // Scenario: JavaScript code only talks about git commit, and prints a hash.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommit(fixture.repo, "second.txt");
    const input = { language: "javascript", code: "// find git commit lines\nconsole.log(log)" };
    appendToolCall(fixture.transcriptPath, { name: "mcp__plugin_context-mode_context-mode__ctx_execute", input, result: `${commitHash} work` });
    assert.equal(executeHook(fixture), "");
});

test("test_hand_commit_of_a_file_the_chat_changed_is_kept: Edit", () => {
    assertHandCommitOfAFileTheChatChangedIsKept("Edit", "file_path");
});

test("test_hand_commit_of_a_file_the_chat_changed_is_kept: Write", () => {
    assertHandCommitOfAFileTheChatChangedIsKept("Write", "file_path");
});

test("test_hand_commit_of_a_file_the_chat_changed_is_kept: NotebookEdit", () => {
    assertHandCommitOfAFileTheChatChangedIsKept("NotebookEdit", "notebook_path");
});

test("test_refused_edit_does_not_keep_a_commit", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    appendToolCall(fixture.transcriptPath, { name: "Edit", input: { file_path: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "denied", isError: true });
    createCommit(fixture.repo, "second.txt");
    assert.equal(executeHook(fixture), "");
});

test("test_edit_through_a_link_to_the_repo_keeps_the_commit", () => {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const linkFolder = `${fixture.repo}-link`;
    symlinkSync(fixture.repo, linkFolder);
    const commitHash = createCommit(fixture.repo, "second.txt");
    appendEditToChat(fixture.transcriptPath, `${linkFolder}/second.txt`);
    assertBlocksWithCommit(executeHook(fixture), commitHash);
});
