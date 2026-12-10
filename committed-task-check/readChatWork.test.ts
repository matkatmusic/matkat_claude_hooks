import { test } from "node:test";
import assert from "node:assert/strict";
import { symlinkSync } from "node:fs";
import { appendEditToChat, appendToolCall, assertBlocksWithCommit, createCommit, executeHook, findTopLevelFolder, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

type CommitResultForm = [string, string, (hash: string) => object, (hash: string) => string];

function listCommitResultForms(): CommitResultForm[] {
    return [
        ["rtk ok line", "Bash", () => ({ command: "rtk git commit -m work" }), (hash) => `ok ${hash}`],
        ["quiet commit then log", "Bash", () => ({ command: "git add . && git commit -qm work && git log -1 --oneline" }), (hash) => `ok\n${hash} work`],
        ["git with a folder flag", "Bash", () => ({ command: "git -C /some/folder commit -m work" }), (hash) => `[detached HEAD ${hash}] work`],
        ["ctx_execute shell", "mcp__plugin_context-mode_context-mode__ctx_execute", () => ({ language: "shell", code: "git commit -m work" }), (hash) => `[main ${hash}] work`],
    ];
}

function assertOwnCommitIsFoundInTheResultForm(formName: string) {
    let formToRun: CommitResultForm | undefined = undefined;
    for (const form of listCommitResultForms()) {
        if (form[0] === formName)
            formToRun = form;
    }
    const [, toolName, buildInput, buildResult] = formToRun!;
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommit(fixture.repo, "second.txt");
    appendToolCall(fixture.transcriptPath, { name: toolName, input: buildInput(commitHash), result: buildResult(commitHash) });
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

function assertHashShownByACommandThatDoesNotCommitIsIgnored() {
    // Scenario: the chat only reads the log.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommit(fixture.repo, "second.txt");
    appendToolCall(fixture.transcriptPath, { name: "Bash", input: { command: "git log --oneline -- commit.txt" }, result: `${commitHash} work` });
    assert.equal(executeHook(fixture), "");
}

function assertCommitTextInCtxExecuteCodeOfAnotherLanguageIsIgnored() {
    // Scenario: JavaScript code only talks about git commit, and prints a hash.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommit(fixture.repo, "second.txt");
    const input = { language: "javascript", code: "// find git commit lines\nconsole.log(log)" };
    appendToolCall(fixture.transcriptPath, { name: "mcp__plugin_context-mode_context-mode__ctx_execute", input, result: `${commitHash} work` });
    assert.equal(executeHook(fixture), "");
}

function assertHandCommitOfAFileTheChatChangedIsKept(toolName: string, pathKey: string) {
    // Scenario: the chat changes a file, and the user commits it outside the chat.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    appendToolCall(fixture.transcriptPath, { name: toolName, input: { [pathKey]: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "ok" });
    const commitHash = createCommit(fixture.repo, "second.txt");
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

function assertRefusedEditDoesNotKeepACommit() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    appendToolCall(fixture.transcriptPath, { name: "Edit", input: { file_path: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "denied", isError: true });
    createCommit(fixture.repo, "second.txt");
    assert.equal(executeHook(fixture), "");
}

function assertEditThroughALinkToTheRepoKeepsTheCommit() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const linkFolder = `${fixture.repo}-link`;
    symlinkSync(fixture.repo, linkFolder);
    const commitHash = createCommit(fixture.repo, "second.txt");
    appendEditToChat(fixture.transcriptPath, `${linkFolder}/second.txt`);
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

test("test_own_commit_is_found_in_the_result_form: rtk ok line", assertOwnCommitIsFoundInTheResultForm.bind(null, "rtk ok line"));

test("test_own_commit_is_found_in_the_result_form: quiet commit then log", assertOwnCommitIsFoundInTheResultForm.bind(null, "quiet commit then log"));

test("test_own_commit_is_found_in_the_result_form: git with a folder flag", assertOwnCommitIsFoundInTheResultForm.bind(null, "git with a folder flag"));

test("test_own_commit_is_found_in_the_result_form: ctx_execute shell", assertOwnCommitIsFoundInTheResultForm.bind(null, "ctx_execute shell"));

test("test_hash_shown_by_a_command_that_does_not_commit_is_ignored", assertHashShownByACommandThatDoesNotCommitIsIgnored);

test("test_commit_text_in_ctx_execute_code_of_another_language_is_ignored", assertCommitTextInCtxExecuteCodeOfAnotherLanguageIsIgnored);

test("test_hand_commit_of_a_file_the_chat_changed_is_kept: Edit", assertHandCommitOfAFileTheChatChangedIsKept.bind(null, "Edit", "file_path"));

test("test_hand_commit_of_a_file_the_chat_changed_is_kept: Write", assertHandCommitOfAFileTheChatChangedIsKept.bind(null, "Write", "file_path"));

test("test_hand_commit_of_a_file_the_chat_changed_is_kept: NotebookEdit", assertHandCommitOfAFileTheChatChangedIsKept.bind(null, "NotebookEdit", "notebook_path"));

test("test_refused_edit_does_not_keep_a_commit", assertRefusedEditDoesNotKeepACommit);

test("test_edit_through_a_link_to_the_repo_keeps_the_commit", assertEditThroughALinkToTheRepoKeepsTheCommit);
