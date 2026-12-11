import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appendCommitToChat, appendEditToChat, appendToolCall, createCommitInChat, executeGit, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

// interface ContentBlock {
//     type: string;
//     id: string;
//     name: string;
//     input: { command: string; file_path: string };
//     tool_use_id: string;
//     content: string;
//     is_error: boolean;
// }

// interface TranscriptLine {
//     type: string;
//     message: { content: ContentBlock[] };
// }

// function readTranscriptLines(transcriptPath: string): TranscriptLine[] {
//     const text = readFileSync(transcriptPath, "utf8");
//     const lines: TranscriptLine[] = [];
//     for (const line of text.split("\n")) {
//         if (line !== "")
//             lines.push(JSON.parse(line));
//     }
//     return lines;
// }

// function assertRecordToolCallAppendsUseLineAndResultLine() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     // Record one tool call.
//     appendToolCall(fixture.transcriptPath, { name: "Bash", input: { command: "ls" }, result: "done" });
//     // The transcript holds two lines.
//     const lines = readTranscriptLines(fixture.transcriptPath);
//     assert.equal(lines.length, 2);
//     // The first line is the tool use and the second line is its result.
//     assert.equal(lines[0].message.content[0].type, "tool_use");
//     assert.equal(lines[0].message.content[0].name, "Bash");
//     assert.equal(lines[1].message.content[0].type, "tool_result");
//     assert.equal(lines[1].message.content[0].content, "done");
// }

// function assertRecordToolCallLinksResultToUseById() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "done" });
//     const lines = readTranscriptLines(fixture.transcriptPath);
//     // The result names the id of the use.
//     assert.equal(lines[1].message.content[0].tool_use_id, lines[0].message.content[0].id);
// }

// function assertRecordToolCallGivesEachCallItsOwnId() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "one" });
//     appendToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "two" });
//     const lines = readTranscriptLines(fixture.transcriptPath);
//     // The two uses have different ids.
//     assert.notEqual(lines[0].message.content[0].id, lines[2].message.content[0].id);
// }

// function assertRecordToolCallDefaultsToNoError() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "done" });
//     // Without isError, the result is not an error.
//     assert.equal(readTranscriptLines(fixture.transcriptPath)[1].message.content[0].is_error, false);
// }

// function assertRecordToolCallMarksErrorResult() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendToolCall(fixture.transcriptPath, { name: "Edit", input: {}, result: "refused", isError: true });
//     // With isError, the result is an error.
//     assert.equal(readTranscriptLines(fixture.transcriptPath)[1].message.content[0].is_error, true);
// }

// function assertRecordToolCallUsesGivenUseLineType() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendToolCall(fixture.transcriptPath, { name: "Bash", input: {}, result: "done", useLineType: "api-request-blob" });
//     // The use line takes the given type.
//     assert.equal(readTranscriptLines(fixture.transcriptPath)[0].type, "api-request-blob");
// }

// function assertRecordCommitInChatWritesHashInResult() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendCommitToChat(fixture.transcriptPath, "abc1234");
//     const lines = readTranscriptLines(fixture.transcriptPath);
//     // The use is a git commit command.
//     assert.ok(lines[0].message.content[0].input.command.startsWith("git commit"));
//     // The result shows the hash.
//     assert.ok(lines[1].message.content[0].content.includes("abc1234"));
// }

// function assertRecordEditInChatWritesEditOfFilePath() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     appendEditToChat(fixture.transcriptPath, "/some/folder/file.txt");
//     const useBlock = readTranscriptLines(fixture.transcriptPath)[0].message.content[0];
//     // The use is an Edit of the given file.
//     assert.equal(useBlock.name, "Edit");
//     assert.equal(useBlock.input.file_path, "/some/folder/file.txt");
// }

// function assertMakeCommitInChatRecordsTheReturnedHash() {
//     const fixture = setUpFixture("pending");
//     writeTranscript(fixture);
//     const commitHash = createCommitInChat(fixture, fixture.repo, "second.txt");
//     // The returned hash is the hash of HEAD.
//     assert.equal(commitHash, executeGit(fixture.repo, ["rev-parse", "--short", "HEAD"]));
//     // The transcript result shows the same hash.
//     const lines = readTranscriptLines(fixture.transcriptPath);
//     assert.ok(lines[1].message.content[0].content.includes(commitHash));
// }

// test("test_recordToolCall_appends_use_line_and_result_line", assertRecordToolCallAppendsUseLineAndResultLine);
// test("test_recordToolCall_links_result_to_use_by_id", assertRecordToolCallLinksResultToUseById);
// test("test_recordToolCall_gives_each_call_its_own_id", assertRecordToolCallGivesEachCallItsOwnId);
// test("test_recordToolCall_defaults_to_no_error", assertRecordToolCallDefaultsToNoError);
// test("test_recordToolCall_marks_error_result", assertRecordToolCallMarksErrorResult);
// test("test_recordToolCall_uses_given_use_line_type", assertRecordToolCallUsesGivenUseLineType);
// test("test_recordCommitInChat_writes_hash_in_result", assertRecordCommitInChatWritesHashInResult);
// test("test_recordEditInChat_writes_edit_of_file_path", assertRecordEditInChatWritesEditOfFilePath);
// test("test_makeCommitInChat_records_the_returned_hash", assertMakeCommitInChatRecordsTheReturnedHash);
