// PostToolUse combiner hook: rewrites the edited file in place and reports it. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function executeScript(toolInput: object): string {
    const scriptPath = join(import.meta.dirname, "commentCombiner.ts");
    const stateDirectory = mkdtempSync(join(tmpdir(), "reflow-state-"));
    return execFileSync("bun", [scriptPath], {
        input: JSON.stringify({ tool_name: "Edit", tool_input: toolInput, transcript_path: "/t/post-session.jsonl", settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: stateDirectory } }),
        encoding: "utf8", stdio: ["pipe", "pipe", "ignore"],
    });
}

function createFileWith(contents: string): string {
    const path = join(mkdtempSync(join(tmpdir(), "reflow-post-")), "sample.ts");
    writeFileSync(path, contents);
    return path;
}

function test_validate_long_wrapped_comment_rewrites_the_file_without_blocking(): void {
    const path = createFileWith(["// A wrapped comment that runs well past the twenty word cap once it",
        "// has been joined back together into one single long line of prose here.",
        "const x = 1;"].join("\n"));
    const out = JSON.parse(executeScript({ file_path: path }));
    assert.equal(out.decision, undefined);
    const payload = JSON.parse(out.hookSpecificOutput.additionalContext);
    assert.deepEqual(payload.rewritten, [{ file: path, lines: [1] }]);
    assert.equal(payload.instruction, undefined);
    assert.equal(readFileSync(path, "utf8").split("\n").length, 2);
}

function test_validate_short_wrapped_comment_reports_the_rewrite_without_blocking(): void {
    const path = createFileWith(["// a wrapped", "// short note", "const x = 1;"].join("\n"));
    const out = JSON.parse(executeScript({ file_path: path }));
    assert.equal(out.decision, undefined);
    assert.equal(out.hookSpecificOutput.hookEventName, "PostToolUse");
    const payload = JSON.parse(out.hookSpecificOutput.additionalContext);
    assert.deepEqual(payload.rewritten, [{ file: path, lines: [1] }]);
    assert.equal(payload.files, undefined);
    assert.equal(readFileSync(path, "utf8"), "// a wrapped short note\nconst x = 1;");
}

function test_validate_commented_out_code_and_already_flat_files_stay_silent(): void {
    const source = ["// const a = 1;", "// const b = 2;", "// a lone flat comment"].join("\n");
    const path = createFileWith(source);
    assert.equal(executeScript({ file_path: path }), "");
    assert.equal(readFileSync(path, "utf8"), source);
}

function test_validate_missing_path_or_notebook_edit_is_silent(): void {
    assert.equal(executeScript({ notebook_path: "/nope/x.ipynb" }), "");
    assert.equal(executeScript({ file_path: "/definitely/not/here.ts" }), "");
}

test("long wrapped comment: rewrites the file without blocking; the Stop hook owns the rewrite ask", test_validate_long_wrapped_comment_rewrites_the_file_without_blocking);
test("short wrapped comment: reports the rewrite without blocking", test_validate_short_wrapped_comment_reports_the_rewrite_without_blocking);
test("commented-out code and already-flat files stay silent", test_validate_commented_out_code_and_already_flat_files_stay_silent);
test("missing path or notebook edit: silent", test_validate_missing_path_or_notebook_edit_is_silent);
