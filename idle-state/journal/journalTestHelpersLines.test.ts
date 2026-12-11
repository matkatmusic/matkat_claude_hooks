import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LogLine } from "./journalTypes.ts";
import { createCrossSessionLine, createPermissionsCommandText, createQueuedCrossSessionLine, createQueuedPromptLine, createTimestamp, createTitleLine, createTypedPromptLine, getSessionId } from "./journalTestHelpers.ts";

// function test_createTitleLineHoldsTheTitleAndTheSessionId(): void {
//     // call the function
//     const line = createTitleLine("my chat");
//     // the line is a custom-title line with the title and the fixed session id
//     assert.deepEqual(line, { type: "custom-title", customTitle: "my chat", sessionId: getSessionId() });
// }

// function test_createTitleLineKeepsAnEmptyTitle(): void {
//     // call the function with an empty title
//     const line = createTitleLine("") as LogLine;
//     // the title stays empty
//     assert.equal(line.customTitle, "");
// }

// function test_createTypedPromptLineHoldsTheTimestampAndTextContent(): void {
//     // call the function with a timestamp and text
//     const timestamp = createTimestamp(1, 9, 5);
//     const line = createTypedPromptLine(timestamp, "fix the page");
//     // the line is a user line from a human with that text
//     assert.deepEqual(line, { type: "user", timestamp, origin: { kind: "human" }, message: { role: "user", content: "fix the page" } });
// }

// function test_createTypedPromptLineKeepsListContentAsItIs(): void {
//     // call the function with a list of parts as the content
//     const parts = [{ type: "text", text: "fix the page" }];
//     const line = createTypedPromptLine(createTimestamp(1, 9, 5), parts) as LogLine;
//     // the content is the same list
//     assert.deepEqual(line.message?.content, parts);
// }

// function test_createQueuedPromptLineHoldsTheTimestampAndPrompt(): void {
//     // call the function with a timestamp and a prompt
//     const timestamp = createTimestamp(1, 9, 6);
//     const line = createQueuedPromptLine(timestamp, "also check the page");
//     // the line is an attachment line of the kind queued_command from a human
//     assert.deepEqual(line, { type: "attachment", timestamp, attachment: { type: "queued_command", prompt: "also check the page", origin: { kind: "human" } } });
// }

// function test_createCrossSessionLineIsAMetaUserLineFromAPeer(): void {
//     // call the function
//     const timestamp = createTimestamp(1, 9, 7);
//     const line = createCrossSessionLine(timestamp, "do the job") as LogLine & { isMeta: boolean };
//     // the line is a user meta line with a peer origin
//     assert.equal(line.type, "user");
//     assert.equal(line.isMeta, true);
//     assert.equal(line.timestamp, timestamp);
//     assert.equal(line.origin?.kind, "peer");
// }

// function test_createCrossSessionLineKeepsTheBodyInTheOriginAndTheContent(): void {
//     // call the function
//     const line = createCrossSessionLine(createTimestamp(1, 9, 7), "do the job") as LogLine;
//     // the body is in the origin and inside the message content
//     assert.equal(line.origin?.body, "do the job");
//     assert.ok(String(line.message?.content).includes("do the job"));
// }

// function test_createCrossSessionLineKeepsAnEmptyBody(): void {
//     // call the function with an empty body
//     const line = createCrossSessionLine(createTimestamp(1, 9, 7), "") as LogLine;
//     // the origin body stays empty
//     assert.equal(line.origin?.body, "");
// }

// function test_createQueuedCrossSessionLineIsAQueuedAttachmentFromAPeer(): void {
//     // call the function
//     const timestamp = createTimestamp(1, 9, 8);
//     const line = createQueuedCrossSessionLine(timestamp, "do the job") as LogLine;
//     // the line is an attachment line of the kind queued_command with a peer origin
//     assert.equal(line.type, "attachment");
//     assert.equal(line.timestamp, timestamp);
//     assert.equal(line.attachment?.type, "queued_command");
//     assert.equal(line.attachment?.origin?.kind, "peer");
// }

// function test_createQueuedCrossSessionLineKeepsTheBodyInTheOriginAndThePrompt(): void {
//     // call the function
//     const line = createQueuedCrossSessionLine(createTimestamp(1, 9, 8), "do the job") as LogLine;
//     // the body is in the origin and inside the prompt
//     assert.equal(line.attachment?.origin?.body, "do the job");
//     assert.ok(String(line.attachment?.prompt).includes("do the job"));
// }

// function test_createPermissionsCommandTextStartsWithTheCommandNameTag(): void {
//     // call the function
//     const text = createPermissionsCommandText();
//     // the text starts with the command-name tag of the permissions command
//     assert.equal(text.startsWith("<command-name>/permissions</command-name>"), true);
// }

// function test_createPermissionsCommandTextHasThreeTagLines(): void {
//     // call the function
//     const text = createPermissionsCommandText();
//     // the text has three rows, one for each tag
//     assert.equal(text.split("\n").length, 3);
// }

// function test_createPermissionsCommandTextEndsWithAnEmptyArgumentsTag(): void {
//     // call the function
//     const text = createPermissionsCommandText();
//     // the last tag is the empty command-args tag
//     assert.equal(text.endsWith("<command-args></command-args>"), true);
// }

// test("createTitleLine holds the title and the session id", test_createTitleLineHoldsTheTitleAndTheSessionId);
// test("createTitleLine keeps an empty title", test_createTitleLineKeepsAnEmptyTitle);
// test("createTypedPromptLine holds the timestamp and text content", test_createTypedPromptLineHoldsTheTimestampAndTextContent);
// test("createTypedPromptLine keeps list content as it is", test_createTypedPromptLineKeepsListContentAsItIs);
// test("createQueuedPromptLine holds the timestamp and prompt", test_createQueuedPromptLineHoldsTheTimestampAndPrompt);
// test("createCrossSessionLine is a meta user line from a peer", test_createCrossSessionLineIsAMetaUserLineFromAPeer);
// test("createCrossSessionLine keeps the body in the origin and the content", test_createCrossSessionLineKeepsTheBodyInTheOriginAndTheContent);
// test("createCrossSessionLine keeps an empty body", test_createCrossSessionLineKeepsAnEmptyBody);
// test("createQueuedCrossSessionLine is a queued attachment from a peer", test_createQueuedCrossSessionLineIsAQueuedAttachmentFromAPeer);
// test("createQueuedCrossSessionLine keeps the body in the origin and the prompt", test_createQueuedCrossSessionLineKeepsTheBodyInTheOriginAndThePrompt);
// test("createPermissionsCommandText starts with the command-name tag", test_createPermissionsCommandTextStartsWithTheCommandNameTag);
// test("createPermissionsCommandText has three tag lines", test_createPermissionsCommandTextHasThreeTagLines);
// test("createPermissionsCommandText ends with an empty arguments tag", test_createPermissionsCommandTextEndsWithAnEmptyArgumentsTag);
