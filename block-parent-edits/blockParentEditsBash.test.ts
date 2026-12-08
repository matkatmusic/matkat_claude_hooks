#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tmpdir } from "node:os";
import { executeHook, writeTranscript } from "./blockParentEditsHelpers.ts";

function test_is_bash_python_c_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "python3 -c \"open('a.txt','w').write('x')\"" },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_stderr_redirect_to_a_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command: "make 2> err.log" } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_redirect_into_idle_state_folder_allowed(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const command = `echo '{}' > ${tmpdir()}/.idleState/x.json`;
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command } });
    assert.equal(output, "");
}

function test_is_bash_redirect_into_idle_state_plus_second_redirect_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const command = `echo '{}' > ${tmpdir()}/.idleState/x.json && echo hi > out.txt`;
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Bash", tool_input: { command } });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_sd_substitution_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "sd 'Invoke the following skill:' 'invoke this skill exactly:' scripts/tackle-tasks/shared/planPrompt.ts" },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_single_redirect_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: 'echo "done $(date +%s)" > ~/.claude/turn-counters/$CLAUDE_CODE_SESSION_ID.done' },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_append_redirect_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "echo '- note' >> /Users/someone/.claude/projects/demo/memory/MEMORY.md" },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_heredoc_to_new_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "cat > scripts/tackle-tasks/shared/dumpPromptShapes.ts <<'EOF'\nimport { mkdirSync } from \"node:fs\";\nEOF" },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_heredoc_append_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "cat >> scripts/tackle-tasks/resetTask.test.ts <<'EOF'\ntest(\"x\", () => {});\nEOF" },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function test_is_bash_python_heredoc_rewriting_a_file_denied(): void {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const output = executeHook({
        session_id: "test-session",
        transcript_path,
        tool_name: "Bash",
        tool_input: { command: "python3 - <<'PYEOF'\np=\"scripts/tackle-tasks/shared/planPrompt.ts\"\nopen(p,\"w\").write(open(p).read())\nPYEOF" },
    });
    assert.match(output, /"permissionDecision":"deny"/);
}

function main(): void {
    test("main session on claude-fable-5-1, Bash python -c: denied", test_is_bash_python_c_denied);
    test("main session on claude-fable-5-1, Bash stderr redirect to a file: denied", test_is_bash_stderr_redirect_to_a_file_denied);
    test("main session on claude-fable-5-1, Bash redirect into a .idleState folder: allowed", test_is_bash_redirect_into_idle_state_folder_allowed);
    test("main session on claude-fable-5-1, Bash redirect into .idleState plus a second redirect: denied", test_is_bash_redirect_into_idle_state_plus_second_redirect_denied);
    test("main session on claude-fable-5-1, Bash sd substitution: denied", test_is_bash_sd_substitution_denied);
    test("main session on claude-fable-5-1, Bash single redirect: denied", test_is_bash_single_redirect_denied);
    test("main session on claude-fable-5-1, Bash append redirect: denied", test_is_bash_append_redirect_denied);
    test("main session on claude-fable-5-1, Bash heredoc to new file: denied", test_is_bash_heredoc_to_new_file_denied);
    test("main session on claude-fable-5-1, Bash heredoc append: denied", test_is_bash_heredoc_append_denied);
    test("main session on claude-fable-5-1, Bash python heredoc rewriting a file: denied", test_is_bash_python_heredoc_rewriting_a_file_denied);
}

if (import.meta.main) {
    main();
}
