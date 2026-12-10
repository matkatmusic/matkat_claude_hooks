// PostToolUse logger hook: records the edited file path in the session state. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function executeScript(toolInput: object, stateDirectory: string): string {
    const scriptPath = join(import.meta.dirname, "commentCombinerLogger.ts");
    return execFileSync("bun", [scriptPath], {
        input: JSON.stringify({ tool_name: "Edit", tool_input: toolInput, transcript_path: "/t/post-session.jsonl", settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: stateDirectory } }),
        encoding: "utf8", stdio: ["pipe", "pipe", "ignore"],
    });
}

function createStateDirectory(): string {
    return mkdtempSync(join(tmpdir(), "reflow-state-"));
}

function createFileWith(contents: string): string {
    const path = join(mkdtempSync(join(tmpdir(), "reflow-post-")), "sample.ts");
    writeFileSync(path, contents);
    return path;
}

function test_validate_an_edited_file_path_is_recorded_once_in_the_session_state(): void {
    const path = createFileWith("const x = 1;");
    const stateDirectory = createStateDirectory();
    executeScript({ file_path: path }, stateDirectory);
    executeScript({ file_path: path }, stateDirectory);
    const state = JSON.parse(readFileSync(join(stateDirectory, "post-session.json"), "utf8"));
    let timesRecorded = 0;
    for (const recorded of state.editedFiles) {
        if (recorded === path)
            timesRecorded++;
    }
    assert.equal(timesRecorded, 1);
}

function test_validate_an_edit_is_recorded_well_inside_the_dispatcher_timeout(): void {
    const path = createFileWith("const x = 1;");
    const start = performance.now();
    executeScript({ file_path: path }, createStateDirectory());
    const elapsedMs = performance.now() - start;
    assert.ok(elapsedMs < 10_000, `hook took ${elapsedMs}ms`);
}

function test_validate_missing_path_or_notebook_edit_is_silent(): void {
    const stateDirectory = createStateDirectory();
    assert.equal(executeScript({ notebook_path: "/nope/x.ipynb" }, stateDirectory), "");
    assert.equal(executeScript({ file_path: "/definitely/not/here.ts" }, stateDirectory), "");
}

test("an edited file path is recorded once in the session state", test_validate_an_edited_file_path_is_recorded_once_in_the_session_state);
test("an edit is recorded well inside the dispatcher's 60 second timeout", test_validate_an_edit_is_recorded_well_inside_the_dispatcher_timeout);
test("missing path or notebook edit: silent", test_validate_missing_path_or_notebook_edit_is_silent);
