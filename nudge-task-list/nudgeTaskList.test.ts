import { test } from "node:test";
import assert from "node:assert/strict";
import { isStartingWork, getNudgeText, getNoIdNote, getReason } from "./nudgeTaskList.ts";
import { executeHook } from "./nudgeTaskListTestHelpers.ts";

test("matches replies that announce work is starting", () => {
    assert.ok(isStartingWork("There are 4 things to do here."));
    assert.ok(isStartingWork("Starting on the parser now."));
    assert.ok(isStartingWork("starting with the hook file"));
    assert.ok(isStartingWork("Registering the hook, then fanning out three subagents."));
});

test("ignores ordinary replies", () => {
    assert.ok(!isStartingWork("Done. Tests pass."));
    assert.ok(!isStartingWork("The build is starting up slowly."));
});

test("matches whole words only", () => {
    assert.ok(!isStartingWork("I am restarting once the cache clears."));
    assert.ok(!isStartingWork("The things to doctor are listed."));
    assert.ok(isStartingWork("Okay, starting on it."));
});

test("ignores phrases inside quotes or backticks", () => {
    assert.ok(!isStartingWork('The phrase "starting with" is a trigger word.'));
    assert.ok(!isStartingWork("The phrase `starting with` is a trigger word."));
    assert.ok(!isStartingWork("The phrase “starting with” is a trigger word."));
    assert.ok(isStartingWork('He said "hello". Starting with the parser.'));
});

test("blocks the first stop and lets the second stop pass", () => {
    const message = "Starting on the parser now.";
    assert.ok(executeHook({ last_assistant_message: message }).includes('"block"'));
    assert.equal(executeHook({ last_assistant_message: message, stop_hook_active: true }), "");
});

test("adds the note and setup help only when the id check gives a message", () => {
    assert.equal(getReason(""), getNudgeText());
    assert.ok(getReason("help").startsWith(getNudgeText() + getNoIdNote()));
    assert.ok(getReason("help").endsWith("\nhelp"));
});

test("a bad id value gets the note and setup help", () => {
    const output = JSON.parse(executeHook({ last_assistant_message: "Starting on the parser now." }, "../tasks"));
    assert.ok(output.reason.includes(getNoIdNote()));
});
