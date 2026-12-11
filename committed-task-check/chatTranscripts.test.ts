import { test } from "node:test";
import { appendToolCall, assertBlocksWithCommit, createCommit, executeHook, findTopLevelFolder, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";
import { assertSubagentCommitAndEditAreKept } from "./chatTranscriptsTestHelpers.ts";

test("test_edit_that_is_only_in_an_api_request_blob_line_keeps_the_commit", () => {
    // At Stop time the current turn can exist only as api-request-blob lines.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    appendToolCall(fixture.transcriptPath, { name: "Edit", input: { file_path: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "ok", useLineType: "api-request-blob" });
    const commitHash = createCommit(fixture.repo, "second.txt");
    assertBlocksWithCommit(executeHook(fixture), commitHash);
});

test("test_subagent_commit_and_edit_are_kept: subagents", () => {
    assertSubagentCommitAndEditAreKept("subagents");
});

test("test_subagent_commit_and_edit_are_kept: subagents/workflows/wf_one", () => {
    assertSubagentCommitAndEditAreKept("subagents/workflows/wf_one");
});
