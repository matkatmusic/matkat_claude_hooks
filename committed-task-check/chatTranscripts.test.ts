import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { appendCommitToChat, appendEditToChat, appendToolCall, assertBlocksWithCommit, createCommit, executeHook, findTopLevelFolder, readReason, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

function assertEditThatIsOnlyInAnApiRequestBlobLineKeepsTheCommit() {
    // At Stop time the current turn can exist only as api-request-blob lines.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    appendToolCall(fixture.transcriptPath, { name: "Edit", input: { file_path: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "ok", useLineType: "api-request-blob" });
    const commitHash = createCommit(fixture.repo, "second.txt");
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

function assertSubagentCommitAndEditAreKept(subagentFolder: string) {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const folder = `${fixture.transcriptPath.replace(/\.jsonl$/, "")}/${subagentFolder}`;
    mkdirSync(folder, { recursive: true });
    const subagentTranscript = `${folder}/agent-one.jsonl`;
    const committedHash = createCommit(fixture.repo, "committed.txt");
    appendCommitToChat(subagentTranscript, committedHash);
    appendEditToChat(subagentTranscript, `${findTopLevelFolder(fixture.repo)}/edited.txt`);
    const editedHash = createCommit(fixture.repo, "edited.txt");
    const reason = readReason(executeHook(fixture));
    assert.ok(reason.includes(committedHash));
    assert.ok(reason.includes(editedHash));
}

test("test_edit_that_is_only_in_an_api_request_blob_line_keeps_the_commit", assertEditThatIsOnlyInAnApiRequestBlobLineKeepsTheCommit);

test("test_subagent_commit_and_edit_are_kept: subagents", assertSubagentCommitAndEditAreKept.bind(null, "subagents"));

test("test_subagent_commit_and_edit_are_kept: subagents/workflows/wf_one", assertSubagentCommitAndEditAreKept.bind(null, "subagents/workflows/wf_one"));
