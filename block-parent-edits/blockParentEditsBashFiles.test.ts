#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook, writeTranscript } from "./blockParentEditsHelpers.ts";

function test_is_bash_cp_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "cp a.txt b.txt" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_mv_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "mv a.txt b.txt" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_rm_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "rm -rf foo" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_mkdir_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "mkdir -p foo/bar" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_touch_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "touch newfile.txt" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_chmod_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "chmod +x script.sh" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_redirect_to_dev_null_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "git merge-tree --write-tree a b >/dev/null 2>&1" },
    });
    assert.equal(output, "");
}

function test_is_bash_redirect_to_a_real_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "echo hi > out.txt" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_rg_o_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ transcript_path, tool_name: "Bash", tool_input: { command: "rg -o foo | head -2" } });
    assert.equal(output, "");
}

function test_is_bash_grep_o_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ transcript_path, tool_name: "Bash", tool_input: { command: "grep -o foo file.txt" } });
    assert.equal(output, "");
}

function test_is_bash_rg_with_other_flags_before_o_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ transcript_path, tool_name: "Bash", tool_input: { command: "rg -m1 -o 'model \\S+' /tmp/some.log" } });
    assert.equal(output, "");
}

function test_is_bash_sort_o_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "sort -o out.txt in" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_rg_piped_into_sort_o_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "rg foo in | sort -o out.txt" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_rg_redirected_to_a_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "rg foo > out.txt" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function registerFileCommandTests(): void {
    test("main session on claude-fable-5-1, Bash cp: denied", test_is_bash_cp_denied);
    test("main session on claude-fable-5-1, Bash mv: denied", test_is_bash_mv_denied);
    test("main session on claude-fable-5-1, Bash rm: denied", test_is_bash_rm_denied);
    test("main session on claude-fable-5-1, Bash mkdir: denied", test_is_bash_mkdir_denied);
    test("main session on claude-fable-5-1, Bash touch: denied", test_is_bash_touch_denied);
    test("main session on claude-fable-5-1, Bash chmod: denied", test_is_bash_chmod_denied);
}

function main(): void {
    registerFileCommandTests();
    test("main session on claude-fable-5-1, Bash redirect to /dev/null: allowed", test_is_bash_redirect_to_dev_null_allowed);
    test("main session on claude-fable-5-1, Bash redirect to a real file: denied", test_is_bash_redirect_to_a_real_file_denied);
    test("main session on claude-fable-5-1, Bash rg -o: allowed", test_is_bash_rg_o_allowed);
    test("main session on claude-fable-5-1, Bash grep -o: allowed", test_is_bash_grep_o_allowed);
    test("main session on claude-fable-5-1, Bash rg with other flags before -o: allowed", test_is_bash_rg_with_other_flags_before_o_allowed);
    test("main session on claude-fable-5-1, Bash sort -o file: denied", test_is_bash_sort_o_file_denied);
    test("main session on claude-fable-5-1, Bash rg piped into sort -o file: denied", test_is_bash_rg_piped_into_sort_o_file_denied);
    test("main session on claude-fable-5-1, Bash rg redirected to a file: denied", test_is_bash_rg_redirected_to_a_file_denied);
}

if (import.meta.main) {
    main();
}
