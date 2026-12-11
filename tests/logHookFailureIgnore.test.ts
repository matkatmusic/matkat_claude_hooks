// The .gitignore part of the logHookFailure.ts test set.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { logHookFailure } from "../anything-for-me/mod/hooks/logHookFailure.ts";
import { createFakeEngine, getFailure } from "../tmux-helper/mod/hooks/logHookFailureStubs.ts";

test("test_logHookFailure_makes_the_ignore_file_for_a_git_folder", async () => {
    const { engine, files } = createFakeEngine({ files: { "/work/p/.git": "" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get("/work/p/.gitignore"), ".claude_hooks/\n");
});

test("test_logHookFailure_makes_no_ignore_file_with_no_git_folder", async () => {
    const { engine, files } = createFakeEngine();
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.has("/work/p/.gitignore"), false);
});

test("test_logHookFailure_keeps_an_ignore_file_that_ends_with_the_ignore_line", async () => {
    const { engine, files } = createFakeEngine({ files: { "/work/p/.git": "", "/work/p/.gitignore": "node_modules\n.claude_hooks/\n" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get("/work/p/.gitignore"), "node_modules\n.claude_hooks/\n");
});

test("test_logHookFailure_keeps_an_ignore_file_with_the_ignore_line_in_the_middle", async () => {
    const { engine, files } = createFakeEngine({ files: { "/work/p/.git": "", "/work/p/.gitignore": "a\n.claude_hooks/\nb\n" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get("/work/p/.gitignore"), "a\n.claude_hooks/\nb\n");
});

test("test_logHookFailure_starts_a_new_line_before_the_ignore_line", async () => {
    const { engine, files } = createFakeEngine({ files: { "/work/p/.git": "", "/work/p/.gitignore": "node_modules" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get("/work/p/.gitignore"), "node_modules\n.claude_hooks/\n");
});

test("test_logHookFailure_adds_no_empty_line_after_a_final_line_break", async () => {
    const { engine, files } = createFakeEngine({ files: { "/work/p/.git": "", "/work/p/.gitignore": "node_modules\n" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get("/work/p/.gitignore"), "node_modules\n.claude_hooks/\n");
});

test("test_logHookFailure_fills_an_empty_ignore_file_with_the_ignore_line_only", async () => {
    const { engine, files } = createFakeEngine({ files: { "/work/p/.git": "", "/work/p/.gitignore": "" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get("/work/p/.gitignore"), ".claude_hooks/\n");
});
