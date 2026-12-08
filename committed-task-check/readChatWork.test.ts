import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, symlinkSync } from "node:fs";
import { assertBlocksWithCommit, findTopLevelFolder, makeCommit, readReason, recordCommitInChat, recordEditInChat, recordToolCall, runHook, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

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
    let formToRun: CommitResultForm | undefined;
    for (const form of listCommitResultForms()) {
        if (form[0] === formName)
            formToRun = form;
    }
    const [, toolName, buildInput, buildResult] = formToRun!;
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = makeCommit(fixture.repo, "second.txt");
    recordToolCall(fixture.transcriptPath, { name: toolName, input: buildInput(commitHash), result: buildResult(commitHash) });
    assertBlocksWithCommit(runHook(fixture), commitHash);
}

function assertHashShownByACommandThatDoesNotCommitIsIgnored() {
    // Scenario: the chat only reads the log.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = makeCommit(fixture.repo, "second.txt");
    recordToolCall(fixture.transcriptPath, { name: "Bash", input: { command: "git log --oneline -- commit.txt" }, result: `${commitHash} work` });
    assert.equal(runHook(fixture), "");
}

function assertCommitTextInCtxExecuteCodeOfAnotherLanguageIsIgnored() {
    // Scenario: JavaScript code only talks about git commit, and prints a hash.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = makeCommit(fixture.repo, "second.txt");
    const input = { language: "javascript", code: "// find git commit lines\nconsole.log(log)" };
    recordToolCall(fixture.transcriptPath, { name: "mcp__plugin_context-mode_context-mode__ctx_execute", input, result: `${commitHash} work` });
    assert.equal(runHook(fixture), "");
}

function assertHandCommitOfAFileTheChatChangedIsKept(toolName: string, pathKey: string) {
    // Scenario: the chat changes a file, and the user commits it outside the chat.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: toolName, input: { [pathKey]: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "ok" });
    const commitHash = makeCommit(fixture.repo, "second.txt");
    assertBlocksWithCommit(runHook(fixture), commitHash);
}

function assertRefusedEditDoesNotKeepACommit() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Edit", input: { file_path: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "denied", isError: true });
    makeCommit(fixture.repo, "second.txt");
    assert.equal(runHook(fixture), "");
}

function assertEditThatIsOnlyInAnApiRequestBlobLineKeepsTheCommit() {
    // At Stop time the current turn can exist only as api-request-blob lines.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    recordToolCall(fixture.transcriptPath, { name: "Edit", input: { file_path: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "ok", useLineType: "api-request-blob" });
    const commitHash = makeCommit(fixture.repo, "second.txt");
    assertBlocksWithCommit(runHook(fixture), commitHash);
}

function assertEditThroughALinkToTheRepoKeepsTheCommit() {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const linkFolder = `${fixture.repo}-link`;
    symlinkSync(fixture.repo, linkFolder);
    const commitHash = makeCommit(fixture.repo, "second.txt");
    recordEditInChat(fixture.transcriptPath, `${linkFolder}/second.txt`);
    assertBlocksWithCommit(runHook(fixture), commitHash);
}

function assertSubagentCommitAndEditAreKept(subagentFolder: string) {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const folder = `${fixture.transcriptPath.replace(/\.jsonl$/, "")}/${subagentFolder}`;
    mkdirSync(folder, { recursive: true });
    const subagentTranscript = `${folder}/agent-one.jsonl`;
    const committedHash = makeCommit(fixture.repo, "committed.txt");
    recordCommitInChat(subagentTranscript, committedHash);
    recordEditInChat(subagentTranscript, `${findTopLevelFolder(fixture.repo)}/edited.txt`);
    const editedHash = makeCommit(fixture.repo, "edited.txt");
    const reason = readReason(runHook(fixture));
    assert.ok(reason.includes(committedHash));
    assert.ok(reason.includes(editedHash));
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

test("test_edit_that_is_only_in_an_api_request_blob_line_keeps_the_commit", assertEditThatIsOnlyInAnApiRequestBlobLineKeepsTheCommit);

test("test_edit_through_a_link_to_the_repo_keeps_the_commit", assertEditThroughALinkToTheRepoKeepsTheCommit);

test("test_subagent_commit_and_edit_are_kept: subagents", assertSubagentCommitAndEditAreKept.bind(null, "subagents"));

test("test_subagent_commit_and_edit_are_kept: subagents/workflows/wf_one", assertSubagentCommitAndEditAreKept.bind(null, "subagents/workflows/wf_one"));
