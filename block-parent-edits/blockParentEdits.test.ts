#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook, writeTranscript } from "./blockParentEditsHelpers.ts";

function test_assert_main_session_fable_edit_tool_is_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_assert_main_session_opus_5_edit_tool_is_denied(): void {
    const transcript_path = writeTranscript("claude-opus-5");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_assert_main_session_opus_5_plan_mode_edit_tool_is_allowed(): void {
    const transcript_path = writeTranscript("claude-opus-5");
    const output = executeHook({ transcript_path, permission_mode: "plan", tool_name: "Edit", tool_input: {} });
    assert.equal(output, "");
}

function test_assert_main_session_opus_4_8_edit_tool_is_allowed(): void {
    const transcript_path = writeTranscript("claude-opus-4-8");
    const output = executeHook({ transcript_path, tool_name: "Edit", tool_input: {} });
    assert.equal(output, "");
}

function test_assert_main_session_fable_plan_mode_edit_tool_is_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ transcript_path, permission_mode: "plan", tool_name: "Edit", tool_input: {} });
    assert.equal(output, "");
}

function test_assert_subagent_with_agent_id_and_sonnet_model_edit_tool_is_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook(
        { agent_id: "abc", transcript_path, tool_name: "Edit", tool_input: {} },
        { ...process.env, CLAUDE_CODE_SUBAGENT_MODEL: "claude-sonnet-5" },
    );
    assert.equal(output, "");
}

function test_assert_subagent_with_agent_type_only_and_sonnet_model_edit_tool_is_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook(
        { agent_type: "code-reviewer", transcript_path, tool_name: "Edit", tool_input: {} },
        { ...process.env, CLAUDE_CODE_SUBAGENT_MODEL: "claude-sonnet-5" },
    );
    assert.equal(output, "");
}

function test_assert_subagent_with_fable_model_edit_tool_is_denied(): void {
    const transcript_path = writeTranscript("claude-sonnet-5");
    const output = executeHook(
        { agent_id: "abc", transcript_path, tool_name: "Edit", tool_input: {} },
        { ...process.env, CLAUDE_CODE_SUBAGENT_MODEL: "claude-fable-5-1" },
    );
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_assert_subagent_with_fable_model_bash_ls_is_allowed(): void {
    const transcript_path = writeTranscript("claude-sonnet-5");
    const output = executeHook(
        { agent_id: "abc", transcript_path, tool_name: "Bash", tool_input: { command: "ls" } },
        { ...process.env, CLAUDE_CODE_SUBAGENT_MODEL: "claude-fable-5-1" },
    );
    assert.equal(output, "");
}

function test_assert_main_session_fable_bash_ls_is_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ transcript_path, tool_name: "Bash", tool_input: { command: "ls" } });
    assert.equal(output, "");
}

// weak test (4): same as "main session on claude-fable-5-1, Bash sd at the start: denied"

function test_assert_main_session_fable_bash_sd_right_after_single_pipe_is_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "ls | sd a b" } });
    assert.equal(output, "");
}

function test_assert_main_session_fable_bash_sd_at_the_start_is_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "sd a b file.ts" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_assert_main_session_fable_bash_sd_after_double_pipe_is_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "foo || sd a b f" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_assert_main_session_fable_bash_sd_after_double_ampersand_is_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "foo && sd a b f" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function registerEditToolTests(): void {
    test("main session on claude-fable-5-1, Edit tool: denied", test_assert_main_session_fable_edit_tool_is_denied);
    test("main session on claude-opus-5, Edit tool: denied", test_assert_main_session_opus_5_edit_tool_is_denied);
    test("main session on claude-opus-5, plan mode, Edit tool: allowed", test_assert_main_session_opus_5_plan_mode_edit_tool_is_allowed);
    test("main session on claude-opus-4-8, Edit tool: allowed", test_assert_main_session_opus_4_8_edit_tool_is_allowed);
    test("main session on claude-fable-5-1, plan mode, Edit tool: allowed", test_assert_main_session_fable_plan_mode_edit_tool_is_allowed);
    test("subagent (agent_id), sonnet CLAUDE_CODE_SUBAGENT_MODEL, Edit tool: allowed", test_assert_subagent_with_agent_id_and_sonnet_model_edit_tool_is_allowed);
    test("subagent (agent_type only), sonnet CLAUDE_CODE_SUBAGENT_MODEL, Edit tool: allowed", test_assert_subagent_with_agent_type_only_and_sonnet_model_edit_tool_is_allowed);
    test("subagent, fable CLAUDE_CODE_SUBAGENT_MODEL, Edit tool: denied", test_assert_subagent_with_fable_model_edit_tool_is_denied);
}

function registerBashTests(): void {
    test("subagent, fable CLAUDE_CODE_SUBAGENT_MODEL, Bash ls: allowed", test_assert_subagent_with_fable_model_bash_ls_is_allowed);
    test("main session on claude-fable-5-1, Bash ls: allowed", test_assert_main_session_fable_bash_ls_is_allowed);
    test("main session on claude-fable-5-1, Bash sd right after a single pipe: allowed", test_assert_main_session_fable_bash_sd_right_after_single_pipe_is_allowed);
    test("main session on claude-fable-5-1, Bash sd at the start: denied", test_assert_main_session_fable_bash_sd_at_the_start_is_denied);
    test("main session on claude-fable-5-1, Bash sd after ||: denied", test_assert_main_session_fable_bash_sd_after_double_pipe_is_denied);
    test("main session on claude-fable-5-1, Bash sd after &&: denied", test_assert_main_session_fable_bash_sd_after_double_ampersand_is_denied);
}

function main(): void {
    registerEditToolTests();
    registerBashTests();
}

if (import.meta.main) {
    main();
}
