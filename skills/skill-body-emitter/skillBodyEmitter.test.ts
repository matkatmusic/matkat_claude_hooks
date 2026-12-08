// The emitter checks the skill path, saves a copy of SKILL.md, and prints the steps.
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { assertStopped, buildBody, COMPUTING_SKILL, createFolder, createRepo, createSkill, EMITTER, executeShell, getBackupPath, getInstructionsPath, getNewBodyPath, PLAIN_SKILL, readPrintedCommand, runProgram, SESSION_ID, writeChatLog } from "./skillBodyEmitterTestSupport.ts";

function getPluginRoot(): string {
    return resolve(import.meta.dirname, "../..");
}

// Only the note for Opus and Fable chats names a helper agent.
function getHelperMark(): string {
    return "helper agent";
}

function assertBackupIsEqualToTheSkillFileByteForByte(): void {
    // SKILL.md has Windows line ends, a non-ASCII letter, trailing spaces and no last line break
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\r\nname: demo\r\n---\r\ncafé !`date`  \r\nno last line break");
    // run the build
    buildBody(skillFolder, repo);
    // the copy has the same bytes
    assert.deepEqual(readFileSync(getBackupPath(repo)), readFileSync(join(skillFolder, "SKILL.md")));
}

function assertSecondRunWritesTheNewSkillTextToTheBackup(): void {
    // a first run makes the copy
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    buildBody(skillFolder, repo);
    // SKILL.md changes, then a second run
    writeFileSync(join(skillFolder, "SKILL.md"), `${COMPUTING_SKILL}changed\n`);
    buildBody(skillFolder, repo);
    // the copy holds the new text
    assert.equal(readFileSync(getBackupPath(repo), "utf8"), `${COMPUTING_SKILL}changed\n`);
}

function createHelperChatTest(model: string): () => void {
    function assertChatIsToldToUseAHelper(): void {
        // run the program in a chat of this model
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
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
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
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
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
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
    const result = spawnSync("bun", [EMITTER, SESSION_ID], { cwd: repo, input: `${createSkill(repo, COMPUTING_SKILL)}\n`, env: { ...process.env, HOME: home }, encoding: "utf8" });
    // the run works and names a helper
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(getHelperMark()), result.stdout);
}

function assertStoppedRunPrintsTheStopBodyAndWritesNoFile(): void {
    // run the program on a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, PLAIN_SKILL);
    // the stop body comes back as the output
    assertStopped(runProgram(repo, skillFolder, "claude-opus-5-5"), repo, join(skillFolder, "SKILL.md"));
}

function assertAllTypedPathFormsNameTheSameSkill(): void {
    // build the body with the full folder path
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    const expectedBody = buildBody(skillFolder, repo);
    // each other way to type the same skill gives the same body
    const typedForms = [`${skillFolder}/`, `${skillFolder}/SKILL.md`, "skills/demo skill", "./skills/demo skill/SKILL.md", `"${skillFolder}"`, `'skills/demo skill'`, `  ${skillFolder}  \n`];
    for (const typedText of typedForms)
        assert.equal(buildBody(typedText, repo), expectedBody, typedText);
}

function assertProgramReadsTheTypedPathFromStdinAndExpandsTheHomeFolder(): void {
    // run the script as a program, with a temporary home folder
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    writeChatLog(repo, "claude-sonnet-5-5");
    const result = spawnSync("bun", [EMITTER, SESSION_ID], { cwd: createFolder(), input: "~/skills/demo skill\n", env: { ...process.env, HOME: repo }, encoding: "utf8" });
    // it finds the skill and makes the copy
    assert.equal(result.status, 0, result.stderr);
    assert.ok(readFileSync(getInstructionsPath(repo), "utf8").includes(join(skillFolder, "SKILL.md")), result.stdout);
    assert.ok(existsSync(getBackupPath(repo)));
}

function assertSkillFileBlockMatchesItsAllowedToolsEntryAndRuns(): void {
    // read the permission entry and the block of this skill
    const skillText = readFileSync(join(import.meta.dirname, "SKILL.md"), "utf8");
    const allowedStart = /allowed-tools: Bash\((.+) \*\)\n/.exec(skillText)![1]!;
    const block = /```!\n([\s\S]*?)\n```/.exec(skillText)![1]!;
    // the block starts with the allowed command
    assert.ok(block.startsWith(`${allowedStart} `), block);
    // run the block as Claude Code does, with a path that does not exist
    const missingPath = join(createFolder(), "missing");
    const result = spawnSync("bash", ["-c", block.replace("$ARGUMENTS", missingPath)], { env: { ...process.env, CLAUDE_PLUGIN_ROOT: getPluginRoot() }, encoding: "utf8" });
    // the script runs and names the path
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(missingPath), result.stdout);
}

function createRemoveNewBodyFileTest(model: string): () => void {
    function assertRemoveCommandRemovesTheNewBodyFile(): void {
        // run the program, then save a new body as the conversion does
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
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

test("test_backup_is_equal_to_the_skill_file_byte_for_byte", { timeout: 30000 }, assertBackupIsEqualToTheSkillFileByteForByte);

test("test_second_run_writes_the_new_skill_text_to_the_backup", { timeout: 30000 }, assertSecondRunWritesTheNewSkillTextToTheBackup);

describe("helper chats", registerHelperChatTests);

describe("follow the file chats", registerFollowTheFileChatTests);

describe("remove both files", registerRemoveBothFilesTests);

test("test_chat_with_no_chat_log_yet_is_told_to_use_a_helper", { timeout: 30000 }, assertChatWithNoChatLogYetIsToldToUseAHelper);

test("test_a_stopped_run_prints_the_stop_body_and_writes_no_file", { timeout: 30000 }, assertStoppedRunPrintsTheStopBodyAndWritesNoFile);

test("test_all_typed_path_forms_name_the_same_skill", { timeout: 30000 }, assertAllTypedPathFormsNameTheSameSkill);

test("test_program_reads_the_typed_path_from_stdin_and_expands_the_home_folder", { timeout: 30000 }, assertProgramReadsTheTypedPathFromStdinAndExpandsTheHomeFolder);

test("test_skill_file_block_matches_its_allowed_tools_entry_and_runs", { timeout: 30000 }, assertSkillFileBlockMatchesItsAllowedToolsEntryAndRuns);

describe("remove new body file", registerRemoveNewBodyFileTests);
