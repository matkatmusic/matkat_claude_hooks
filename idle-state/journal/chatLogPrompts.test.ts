import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertLineIsNotMatched, createPluginPromptLine } from "./chatLogPromptsTestHelpers.ts";
import { buildAdditions, createCrossSessionLine, createLocalLine, createPermissionsCommandText, createQueuedCrossSessionLine, createQueuedPromptLine, createTimestamp, createTypedPromptLine, getFirstItemTime } from "./journalTestHelpers.ts";

test("test_local_command_line_is_matched_by_its_command_message", () => {
    // a built-in command has no origin, and the handoff names its command-message tag
    const line = createLocalLine(createPermissionsCommandText());
    assert.equal(getFirstItemTime([line], "<command-message>permissions</command-message>"), "09:00");
});

test("test_local_command_output_is_not_matched", () => {
    assertLineIsNotMatched(createLocalLine("<local-command-stdout>Set model to Opus</local-command-stdout>"), "<local-command-stdout>");
});

test("test_plugin_command_line_is_not_matched", () => {
    const line = { ...createLocalLine(createPermissionsCommandText()), origin: { kind: "plugin", name: "idle-state" } };
    assertLineIsNotMatched(line, "<command-message>permissions</command-message>");
});

test("test_command_line_without_row_source_is_not_matched", () => {
    const line = { ...createLocalLine(createPermissionsCommandText()), rowSource: undefined };
    assertLineIsNotMatched(line, "<command-message>permissions</command-message>");
});

test("test_entry_gets_the_local_time_of_its_typed_prompt", () => {
    // the log holds one typed prompt at 09:05
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "please fix the login page now")];
    // the entry names the first 6 words, so it gets 09:05
    assert.equal(getFirstItemTime(lines, "please fix the login page now"), "09:05");
});

test("test_prompt_with_text_parts_is_matched", () => {
    // a prompt with an image is stored as a list of parts
    const parts = [{ type: "image" }, { type: "text", text: "look at this broken page please" }];
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 6), parts)];
    assert.equal(getFirstItemTime(lines, "look at this broken page please"), "09:06");
});

test("test_queued_typed_prompt_is_matched", () => {
    // a prompt typed while the chat works is stored only as a queued line
    const lines = [createQueuedPromptLine(createTimestamp(1, 9, 7), "also check the second page too")];
    assert.equal(getFirstItemTime(lines, "also check the second page too"), "09:07");
});

test("test_message_from_another_chat_is_matched_by_its_inner_text", () => {
    // a helper chat gets its job from another chat
    const lines = [createCrossSessionLine(createTimestamp(1, 9, 8), "Job: gather the facts of each chat")];
    assert.equal(getFirstItemTime(lines, "Job: gather the facts of each"), "09:08");
});

test("test_queued_message_from_another_chat_is_matched", () => {
    const lines = [createQueuedCrossSessionLine(createTimestamp(1, 9, 9), "Next job: gather one more day")];
    assert.equal(getFirstItemTime(lines, "Next job: gather one more day"), "09:09");
});

test("test_slash_command_is_matched_by_its_stored_text", () => {
    const content = "<command-message>handoff-state</command-message> <command-name>/handoff-state</command-name>";
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 10), content)];
    assert.equal(getFirstItemTime(lines, "<command-message>handoff-state</command-message>"), "09:10");
});

test("test_extra_spaces_do_not_change_the_match", () => {
    // the log holds runs of spaces and a line break; the entry holds single spaces
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 11), "Step 1 is wrong.   In\nfact, replace it")];
    assert.equal(getFirstItemTime(lines, "Step 1 is wrong. In fact,"), "09:11");
});

test("test_lines_that_are_not_prompts_are_not_matched", () => {
    // a plugin line, a meta line without origin and a subagent report hold the same words
    const text = "same words in every line here";
    const timestamp = createTimestamp(1, 8, 0);
    const linesThatAreNotPrompts = [
        { type: "user", timestamp, origin: { kind: "plugin" }, message: { content: text } },
        { type: "user", timestamp, isMeta: true, message: { content: text } },
        { type: "user", timestamp, isMeta: true, origin: { kind: "peer", body: text, senderTaskId: "a1" }, message: { content: text } },
    ];
    const lines = [...linesThatAreNotPrompts, createTypedPromptLine(createTimestamp(1, 9, 12), text)];
    // only the typed prompt counts
    assert.equal(getFirstItemTime(lines, text), "09:12");
});

test("test_plugin_prompt_sent_as_user_is_matched", () => {
    // a plugin sends the prompt as the user
    const lines = [createPluginPromptLine(createTimestamp(1, 9, 40), "check the open tasks", true)];
    assert.equal(getFirstItemTime(lines, "check the open tasks"), "09:40");
});

test("test_plugin_prompt_without_as_user_is_not_matched", () => {
    // the plugin line has no asUser key
    const lines = [createPluginPromptLine(createTimestamp(1, 9, 40), "check the open tasks")];
    function buildWithPluginStart(): void {
        buildAdditions(lines, ["check the open tasks"]);
    }
    assert.throws(buildWithPluginStart, /check the open tasks/);
});

test("test_plugin_prompt_with_as_user_false_is_not_matched", () => {
    // the plugin says the prompt is not from the user
    const lines = [createPluginPromptLine(createTimestamp(1, 9, 40), "check the open tasks", false)];
    function buildWithPluginStart(): void {
        buildAdditions(lines, ["check the open tasks"]);
    }
    assert.throws(buildWithPluginStart, /check the open tasks/);
});
