// The note that the emitter prints for each chat model, and the remove command in it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createFolder, createRepo, createSkill, executeShell, getBackupPath, getComputingSkill, getEmitterPath, getInstructionsPath, getNewBodyPath, getSessionId, readPrintedCommand, runProgram } from "./skillBodyEmitterTestSupport.ts";
import { getHelperMark } from "./skillBodyEmitterChatNoteTestHelpers.ts";

test("test_claude-opus-5-5_chat_is_told_to_use_a_helper", { timeout: 30000 }, () => {
    // run the program in a chat of this model
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-opus-5-5");
    // the note names the file and a helper
    assert.ok(note.includes(getInstructionsPath(repo)), note);
    assert.ok(note.includes(getHelperMark()), note);
});

test("test_claude-fable-5-2_chat_is_told_to_use_a_helper", { timeout: 30000 }, () => {
    // run the program in a chat of this model
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-fable-5-2");
    // the note names the file and a helper
    assert.ok(note.includes(getInstructionsPath(repo)), note);
    assert.ok(note.includes(getHelperMark()), note);
});

test("test_claude-sonnet-5-5_chat_is_told_to_follow_the_file_itself", { timeout: 30000 }, () => {
    // run the program in a chat of this model
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-sonnet-5-5");
    // the note names the file and no helper
    assert.ok(note.includes(getInstructionsPath(repo)), note);
    assert.ok(!note.includes(getHelperMark()), note);
});

test("test_claude-opus-4-8_chat_is_told_to_follow_the_file_itself", { timeout: 30000 }, () => {
    // run the program in a chat of this model
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-opus-4-8");
    // the note names the file and no helper
    assert.ok(note.includes(getInstructionsPath(repo)), note);
    assert.ok(!note.includes(getHelperMark()), note);
});

test("test_claude-haiku-5-5_chat_is_told_to_follow_the_file_itself", { timeout: 30000 }, () => {
    // run the program in a chat of this model
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-haiku-5-5");
    // the note names the file and no helper
    assert.ok(note.includes(getInstructionsPath(repo)), note);
    assert.ok(!note.includes(getHelperMark()), note);
});

test("test_the_remove_command_for_claude-opus-5-5_removes_both_files", { timeout: 30000 }, () => {
    // run the program, which writes both files
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-opus-5-5");
    assert.ok(existsSync(getInstructionsPath(repo)), note);
    assert.ok(existsSync(getBackupPath(repo)), note);
    // run the printed remove command, with no new body file
    executeShell(readPrintedCommand(note, "rm -f '"));
    // both files are gone
    assert.ok(!existsSync(getInstructionsPath(repo)), note);
    assert.ok(!existsSync(getBackupPath(repo)), note);
});

test("test_the_remove_command_for_claude-sonnet-5-5_removes_both_files", { timeout: 30000 }, () => {
    // run the program, which writes both files
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-sonnet-5-5");
    assert.ok(existsSync(getInstructionsPath(repo)), note);
    assert.ok(existsSync(getBackupPath(repo)), note);
    // run the printed remove command, with no new body file
    executeShell(readPrintedCommand(note, "rm -f '"));
    // both files are gone
    assert.ok(!existsSync(getInstructionsPath(repo)), note);
    assert.ok(!existsSync(getBackupPath(repo)), note);
});

test("test_chat_with_no_chat_log_yet_is_told_to_use_a_helper", { timeout: 30000 }, () => {
    // the first message of a chat: the projects folder exists, but this chat has no log
    const repo = createRepo();
    const home = createFolder();
    mkdirSync(join(home, ".claude", "projects", "demo"), { recursive: true });
    const result = spawnSync("bun", [getEmitterPath(), getSessionId()], { cwd: repo, input: `${createSkill(repo, getComputingSkill())}\n`, env: { ...process.env, HOME: home }, encoding: "utf8" });
    // the run works and names a helper
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(getHelperMark()), result.stdout);
});

test("test_the_remove_command_for_claude-opus-5-5_removes_the_new_body_file", { timeout: 30000 }, () => {
    // run the program, then save a new body as the conversion does
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-opus-5-5");
    writeFileSync(getNewBodyPath(repo), "new body\n");
    // run the printed remove command
    executeShell(readPrintedCommand(note, "rm -f '"));
    // the new body file is gone
    assert.ok(!existsSync(getNewBodyPath(repo)), note);
});

test("test_the_remove_command_for_claude-sonnet-5-5_removes_the_new_body_file", { timeout: 30000 }, () => {
    // run the program, then save a new body as the conversion does
    const repo = createRepo();
    const note = runProgram(repo, createSkill(repo, getComputingSkill()), "claude-sonnet-5-5");
    writeFileSync(getNewBodyPath(repo), "new body\n");
    // run the printed remove command
    executeShell(readPrintedCommand(note, "rm -f '"));
    // the new body file is gone
    assert.ok(!existsSync(getNewBodyPath(repo)), note);
});
