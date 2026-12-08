// No test, because the function starts a program the script could not name: - executeShell
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { assertStopped, buildBody, createFolder, createPlugin, createRepo, createSkill, getBackupPath, getComputingSkill, getFullBodyMark, getInstructionsPath, getNewBodyPath, getPlainSkill, getSessionId, readPrintedCommand, runProgram, writeChatLog } from "./skillBodyEmitterTestSupport.ts";

function assertCreateFolderMakesAnExistingFolder(): void {
    // make a folder
    const folder = createFolder();
    // the folder exists on disk
    assert.ok(statSync(folder).isDirectory());
}

function assertCreateFolderUsesTheFixedNamePrefix(): void {
    // make a folder
    const folder = createFolder();
    // the folder name starts with the fixed prefix
    assert.ok(basename(folder).startsWith("emitter body "), folder);
}

function assertCreateFolderMakesADifferentFolderEachTime(): void {
    // make two folders
    const firstFolder = createFolder();
    const secondFolder = createFolder();
    // the two paths differ
    assert.notEqual(firstFolder, secondFolder);
}

function assertCreateRepoMakesAGitFolder(): void {
    // make a repo
    const repo = createRepo();
    // the repo holds a .git folder
    assert.ok(statSync(join(repo, ".git")).isDirectory());
}

function assertCreateSkillWritesTheSkillText(): void {
    // make a skill with known text
    const parent = createFolder();
    const skillFolder = createSkill(parent, "skill text\n");
    // the SKILL.md file holds that text
    assert.equal(readFileSync(join(skillFolder, "SKILL.md"), "utf8"), "skill text\n");
}

function assertCreateSkillUsesTheDefaultName(): void {
    // make a skill without a name
    const parent = createFolder();
    const skillFolder = createSkill(parent, "x");
    // the folder is parent/skills/demo skill
    assert.equal(skillFolder, join(parent, "skills", "demo skill"));
}

function assertCreateSkillUsesAGivenName(): void {
    // make a skill with a name that holds a space
    const parent = createFolder();
    const skillFolder = createSkill(parent, "x", "other name");
    // the folder uses that name
    assert.equal(skillFolder, join(parent, "skills", "other name"));
    assert.ok(existsSync(join(skillFolder, "SKILL.md")));
}

function assertCreateSkillWorksWhenTheParentFolderIsDeep(): void {
    // make a skill below a parent that does not exist yet
    const parent = join(createFolder(), "a", "b", "c");
    const skillFolder = createSkill(parent, "x");
    // the file exists
    assert.ok(existsSync(join(skillFolder, "SKILL.md")));
}

function assertBuildBodyReturnsTheFullBodyForAComputingSkill(): void {
    // build the body of a skill that computes a value
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // the body is the full body
    assert.ok(body.includes(getFullBodyMark()), body);
}

function assertBuildBodyReturnsTheStopBodyForAPlainSkill(): void {
    // build the body of a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    const body = buildBody(skillFolder, repo);
    // the body is the stop body
    assertStopped(body, repo, join(skillFolder, "SKILL.md"));
}

function assertBuildBodyReadsTheInstructionsFileForAFullBody(): void {
    // build the body of a skill that computes a value
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // the body equals the text of the instructions file
    assert.equal(body, readFileSync(getInstructionsPath(repo), "utf8"));
}

function assertGetInstructionsPathHoldsTheFixedNames(): void {
    // ask for the path
    const repo = "/some/repo";
    // the path has the fixed folder and file name
    assert.equal(getInstructionsPath(repo), "/some/repo/.claude_hooks/skill-body-emitter/demo skill-instructions.md");
}

function assertGetBackupPathUsesTheDefaultName(): void {
    // ask for the path without a name
    const path = getBackupPath("/some/repo");
    // the path uses the default skill name
    assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/demo skill-SKILL.md");
}

function assertGetBackupPathUsesAGivenName(): void {
    // ask for the path with a name
    const path = getBackupPath("/some/repo", "other");
    // the path uses that name
    assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/other-SKILL.md");
}

function assertGetNewBodyPathUsesTheDefaultName(): void {
    // ask for the path without a name
    const path = getNewBodyPath("/some/repo");
    // the path uses the default skill name
    assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/demo skill-new-body.md");
}

function assertGetNewBodyPathUsesAGivenName(): void {
    // ask for the path with a name
    const path = getNewBodyPath("/some/repo", "other");
    // the path uses that name
    assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/other-new-body.md");
}

function assertWriteChatLogWritesOneAssistantLineWithTheModel(): void {
    // write a chat log into a home folder
    const home = createFolder();
    writeChatLog(home, "claude-sonnet-5-5");
    // the file name is the session id
    const logPath = join(home, ".claude", "projects", "demo", `${getSessionId()}.jsonl`);
    const logText = readFileSync(logPath, "utf8");
    // the file holds one line that names the model
    assert.equal(logText.endsWith("\n"), true);
    const lines = logText.trim().split("\n");
    assert.equal(lines.length, 1);
    assert.deepEqual(JSON.parse(lines[0]!), { type: "assistant", message: { model: "claude-sonnet-5-5" } });
}

function assertWriteChatLogKeepsAnEmptyModelName(): void {
    // write a chat log with an empty model name
    const home = createFolder();
    writeChatLog(home, "");
    // the line holds the empty name
    const logText = readFileSync(join(home, ".claude", "projects", "demo", `${getSessionId()}.jsonl`), "utf8");
    assert.equal(JSON.parse(logText.trim()).message.model, "");
}

function assertCreatePluginWritesAnEmptyPluginJson(): void {
    // make a plugin in a folder that does not exist yet
    const folder = join(createFolder(), "new plugin");
    createPlugin(folder);
    // the manifest holds an empty object
    assert.equal(readFileSync(join(folder, ".claude-plugin", "plugin.json"), "utf8"), "{}\n");
}

function assertCreatePluginWorksWhenTheFolderAlreadyExists(): void {
    // make a plugin twice in the same folder
    const folder = createFolder();
    createPlugin(folder);
    createPlugin(folder);
    // the manifest still exists
    assert.ok(existsSync(join(folder, ".claude-plugin", "plugin.json")));
}

function assertAssertStoppedAcceptsAStopBody(): void {
    // a stop body names the reason path and leaves no files
    const repo = createFolder();
    const reasonPath = "/some/reason/SKILL.md";
    // the check does not throw
    assertStopped(`stopped: ${reasonPath}`, repo, reasonPath);
}

function assertAssertStoppedRejectsABodyWithTheFullBodyMark(): void {
    // a body holds the full body mark
    const repo = createFolder();
    const reasonPath = "/some/reason/SKILL.md";
    const body = `${reasonPath} ${getFullBodyMark()}`;
    function checkBody(): void {
        assertStopped(body, repo, reasonPath);
    }
    // the check throws
    assert.throws(checkBody);
}

function assertAssertStoppedRejectsABodyWithoutTheReasonPath(): void {
    // a body does not name the reason path
    const repo = createFolder();
    function checkBody(): void {
        assertStopped("stopped", repo, "/some/reason/SKILL.md");
    }
    // the check throws
    assert.throws(checkBody);
}

function assertAssertStoppedRejectsARepoWithAHooksFolder(): void {
    // the repo holds a .claude_hooks folder
    const repo = createFolder();
    mkdirSync(join(repo, ".claude_hooks"));
    function checkBody(): void {
        assertStopped("stopped /r", repo, "/r");
    }
    // the check throws
    assert.throws(checkBody);
}

function assertAssertStoppedRejectsARepoWithAGitignoreFile(): void {
    // the repo holds a .gitignore file
    const repo = createRepo();
    mkdirSync(join(repo, ".gitignore"));
    function checkBody(): void {
        assertStopped("stopped /r", repo, "/r");
    }
    // the check throws
    assert.throws(checkBody);
}

function assertReadPrintedCommandReturnsTextUpToTheBacktick(): void {
    // a line holds a command inside backticks
    const body = "first line\nRun `bun x.ts a b` now.\nlast line";
    // the command starts at the start text and ends before the backtick
    assert.equal(readPrintedCommand(body, "bun x.ts"), "bun x.ts a b");
}

function assertReadPrintedCommandReturnsTheWholeRestOfALineWithoutBacktick(): void {
    // a line holds the start text and no backtick
    const body = "bun x.ts a b";
    // the whole line comes back
    assert.equal(readPrintedCommand(body, "bun x.ts"), "bun x.ts a b");
}

function assertReadPrintedCommandReturnsTheFirstMatchingLine(): void {
    // two lines hold the start text
    const body = "`cmd one`\n`cmd two`";
    // the first line wins
    assert.equal(readPrintedCommand(body, "cmd"), "cmd one");
}

function assertReadPrintedCommandThrowsWhenNoLineMatches(): void {
    // no line holds the start text
    function readMissingCommand(): string {
        return readPrintedCommand("alpha\nbeta", "gamma");
    }
    // the read throws and names the start text
    assert.throws(readMissingCommand, /no printed command starts with gamma/);
}

function assertReadPrintedCommandThrowsForAnEmptyBody(): void {
    // the body is empty
    function readFromEmptyBody(): string {
        return readPrintedCommand("", "gamma");
    }
    // the read throws
    assert.throws(readFromEmptyBody, /no printed command/);
}

function assertRunProgramStopsForAPlainSkill(): void {
    // run the program on a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    const output = runProgram(repo, skillFolder, "claude-opus-5-5");
    // the output is the stop body
    assertStopped(output, repo, join(skillFolder, "SKILL.md"));
}

function assertRunProgramWritesTheInstructionsFileForAComputingSkill(): void {
    // run the program on a skill that computes a value
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    runProgram(repo, skillFolder, "claude-sonnet-5-5");
    // the instructions file exists and names the skill file
    const instructionsText = readFileSync(getInstructionsPath(repo), "utf8");
    assert.ok(instructionsText.includes(join(skillFolder, "SKILL.md")), instructionsText);
}

function assertRunProgramMakesTheBackupCopy(): void {
    // run the program on a skill that computes a value
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    runProgram(repo, skillFolder, "claude-sonnet-5-5");
    // the backup copy holds the skill text
    assert.equal(readFileSync(getBackupPath(repo), "utf8"), getComputingSkill());
}

function main(): void {
    test("test_create_folder_makes_an_existing_folder", assertCreateFolderMakesAnExistingFolder);
    test("test_create_folder_uses_the_fixed_name_prefix", assertCreateFolderUsesTheFixedNamePrefix);
    test("test_create_folder_makes_a_different_folder_each_time", assertCreateFolderMakesADifferentFolderEachTime);
    test("test_create_repo_makes_a_git_folder", assertCreateRepoMakesAGitFolder);
    test("test_create_skill_writes_the_skill_text", assertCreateSkillWritesTheSkillText);
    test("test_create_skill_uses_the_default_name", assertCreateSkillUsesTheDefaultName);
    test("test_create_skill_uses_a_given_name", assertCreateSkillUsesAGivenName);
    test("test_create_skill_works_when_the_parent_folder_is_deep", assertCreateSkillWorksWhenTheParentFolderIsDeep);
    test("test_build_body_returns_the_full_body_for_a_computing_skill", assertBuildBodyReturnsTheFullBodyForAComputingSkill);
    test("test_build_body_returns_the_stop_body_for_a_plain_skill", assertBuildBodyReturnsTheStopBodyForAPlainSkill);
    test("test_build_body_reads_the_instructions_file_for_a_full_body", assertBuildBodyReadsTheInstructionsFileForAFullBody);
    test("test_get_instructions_path_holds_the_fixed_names", assertGetInstructionsPathHoldsTheFixedNames);
    test("test_get_backup_path_uses_the_default_name", assertGetBackupPathUsesTheDefaultName);
    test("test_get_backup_path_uses_a_given_name", assertGetBackupPathUsesAGivenName);
    test("test_get_new_body_path_uses_the_default_name", assertGetNewBodyPathUsesTheDefaultName);
    test("test_get_new_body_path_uses_a_given_name", assertGetNewBodyPathUsesAGivenName);
    test("test_write_chat_log_writes_one_assistant_line_with_the_model", assertWriteChatLogWritesOneAssistantLineWithTheModel);
    test("test_write_chat_log_keeps_an_empty_model_name", assertWriteChatLogKeepsAnEmptyModelName);
    test("test_create_plugin_writes_an_empty_plugin_json", assertCreatePluginWritesAnEmptyPluginJson);
    test("test_create_plugin_works_when_the_folder_already_exists", assertCreatePluginWorksWhenTheFolderAlreadyExists);
    test("test_assert_stopped_accepts_a_stop_body", assertAssertStoppedAcceptsAStopBody);
    test("test_assert_stopped_rejects_a_body_with_the_full_body_mark", assertAssertStoppedRejectsABodyWithTheFullBodyMark);
    test("test_assert_stopped_rejects_a_body_without_the_reason_path", assertAssertStoppedRejectsABodyWithoutTheReasonPath);
    test("test_assert_stopped_rejects_a_repo_with_a_hooks_folder", assertAssertStoppedRejectsARepoWithAHooksFolder);
    test("test_assert_stopped_rejects_a_repo_with_a_gitignore_file", assertAssertStoppedRejectsARepoWithAGitignoreFile);
    test("test_read_printed_command_returns_text_up_to_the_backtick", assertReadPrintedCommandReturnsTextUpToTheBacktick);
    test("test_read_printed_command_returns_the_whole_rest_of_a_line_without_backtick", assertReadPrintedCommandReturnsTheWholeRestOfALineWithoutBacktick);
    test("test_read_printed_command_returns_the_first_matching_line", assertReadPrintedCommandReturnsTheFirstMatchingLine);
    test("test_read_printed_command_throws_when_no_line_matches", assertReadPrintedCommandThrowsWhenNoLineMatches);
    test("test_read_printed_command_throws_for_an_empty_body", assertReadPrintedCommandThrowsForAnEmptyBody);
    test("test_run_program_stops_for_a_plain_skill", { timeout: 30000 }, assertRunProgramStopsForAPlainSkill);
    test("test_run_program_writes_the_instructions_file_for_a_computing_skill", { timeout: 30000 }, assertRunProgramWritesTheInstructionsFileForAComputingSkill);
    test("test_run_program_makes_the_backup_copy", { timeout: 30000 }, assertRunProgramMakesTheBackupCopy);
}

if (import.meta.main) {
    main();
}
