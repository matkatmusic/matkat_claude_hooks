// The note that the emitter prints for each chat model, and the remove command in it.
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createFolder, createRepo, createSkill, executeShell, getBackupPath, getComputingSkill, getEmitterPath, getInstructionsPath, getNewBodyPath, getSessionId, readPrintedCommand, runProgram } from "./skillBodyEmitterTestSupport.ts";

// Only the note for Opus and Fable chats names a helper agent.
function getHelperMark(): string {
    return "helper agent";
}

function createHelperChatTest(model: string): () => void {
    function assertChatIsToldToUseAHelper(): void {
        // run the program in a chat of this model
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, getComputingSkill()), model);
        // the note names the file and a helper
        assert.ok(note.includes(getInstructionsPath(repo)), note);
        assert.ok(note.includes(getHelperMark()), note);
    }
    return assertChatIsToldToUseAHelper;
}

function registerHelperChatTests(): void {
    for (const model of ["claude-opus-5-5", "claude-fable-5-2"]) {
        test(`test_${model}_chat_is_told_to_use_a_helper`, { timeout: 30000 }, createHelperChatTest(model));
    }
}

function createFollowTheFileChatTest(model: string): () => void {
    function assertChatIsToldToFollowTheFileItself(): void {
        // run the program in a chat of this model
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, getComputingSkill()), model);
        // the note names the file and no helper
        assert.ok(note.includes(getInstructionsPath(repo)), note);
        assert.ok(!note.includes(getHelperMark()), note);
    }
    return assertChatIsToldToFollowTheFileItself;
}

function registerFollowTheFileChatTests(): void {
    for (const model of ["claude-sonnet-5-5", "claude-opus-4-8", "claude-haiku-5-5"]) {
        test(`test_${model}_chat_is_told_to_follow_the_file_itself`, { timeout: 30000 }, createFollowTheFileChatTest(model));
    }
}

function createRemoveBothFilesTest(model: string): () => void {
    function assertRemoveCommandRemovesBothFiles(): void {
        // run the program, which writes both files
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, getComputingSkill()), model);
        const instructionsFileExists = existsSync(getInstructionsPath(repo));
        const backupFileExists = existsSync(getBackupPath(repo));
        const bothFilesExist = instructionsFileExists && backupFileExists;
        assert.ok(bothFilesExist, note);
        // run the printed remove command, with no new body file
        executeShell(readPrintedCommand(note, "rm -f '"));
        // both files are gone
        assert.ok(!existsSync(getInstructionsPath(repo)), note);
        assert.ok(!existsSync(getBackupPath(repo)), note);
    }
    return assertRemoveCommandRemovesBothFiles;
}

function registerRemoveBothFilesTests(): void {
    for (const model of ["claude-opus-5-5", "claude-sonnet-5-5"]) {
        test(`test_the_remove_command_for_${model}_removes_both_files`, { timeout: 30000 }, createRemoveBothFilesTest(model));
    }
}

function assertChatWithNoChatLogYetIsToldToUseAHelper(): void {
    // the first message of a chat: the projects folder exists, but this chat has no log
    const repo = createRepo();
    const home = createFolder();
    mkdirSync(join(home, ".claude", "projects", "demo"), { recursive: true });
    const result = spawnSync("bun", [getEmitterPath(), getSessionId()], { cwd: repo, input: `${createSkill(repo, getComputingSkill())}\n`, env: { ...process.env, HOME: home }, encoding: "utf8" });
    // the run works and names a helper
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(getHelperMark()), result.stdout);
}

function createRemoveNewBodyFileTest(model: string): () => void {
    function assertRemoveCommandRemovesTheNewBodyFile(): void {
        // run the program, then save a new body as the conversion does
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, getComputingSkill()), model);
        writeFileSync(getNewBodyPath(repo), "new body\n");
        // run the printed remove command
        executeShell(readPrintedCommand(note, "rm -f '"));
        // the new body file is gone
        assert.ok(!existsSync(getNewBodyPath(repo)), note);
    }
    return assertRemoveCommandRemovesTheNewBodyFile;
}

function registerRemoveNewBodyFileTests(): void {
    for (const model of ["claude-opus-5-5", "claude-sonnet-5-5"]) {
        test(`test_the_remove_command_for_${model}_removes_the_new_body_file`, { timeout: 30000 }, createRemoveNewBodyFileTest(model));
    }
}

describe("helper chats", registerHelperChatTests);

describe("follow the file chats", registerFollowTheFileChatTests);

describe("remove both files", registerRemoveBothFilesTests);

test("test_chat_with_no_chat_log_yet_is_told_to_use_a_helper", { timeout: 30000 }, assertChatWithNoChatLogYetIsToldToUseAHelper);

describe("remove new body file", registerRemoveNewBodyFileTests);
