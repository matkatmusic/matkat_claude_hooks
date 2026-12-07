// The emitter checks the typed skill path, saves a copy of its SKILL.md, and prints the steps with real values.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { generateInstructionsFile } from "./SkillBodyEmitter.ts";

// Retired on 2026-12-07: step 2 fills real values into the text, so it is no longer a copy of conversion-steps.md.
// test("test_printed_skill_body_is_an_exact_copy_of_conversion_steps", { timeout: 30000 }, () => {
//     const printedText = execFileSync("bun", [join(import.meta.dirname, "SkillBodyEmitter.ts")], { encoding: "utf8", input: "" });
//     const stepsText = readFileSync(join(import.meta.dirname, "conversion-steps.md"), "utf8");
//     assert.equal(printedText, stepsText);
// });

const EMITTER = join(import.meta.dirname, "SkillBodyEmitter.ts");
const PLUGIN_ROOT = resolve(import.meta.dirname, "../..");
// Only the full body holds the block examples, so this text tells a full body from a stop body.
const FULL_BODY_MARK = "<<'HEREDOC'";
// Only the note for Opus and Fable chats names a helper agent.
const HELPER_MARK = "helper agent";
const SESSION_ID = "abcdef12-3456-7890-abcd-ef1234567890";
const COMPUTING_SKILL = "---\nname: demo\n---\nThe date is !`date`.\n";
const PLAIN_SKILL = "---\nname: demo\nallowed-tools: Bash(bun \"${CLAUDE_SKILL_DIR}/x.ts\" *)\n---\nprint out \"hello <username>\".\n";

function createFolder(): string {
    return realpathSync(mkdtempSync(join(tmpdir(), "emitter body ")));
}

function createRepo(): string {
    const repo = createFolder();
    const result = spawnSync("git", ["-C", repo, "init", "-q"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return repo;
}

function createSkill(parent: string, skillText: string, name = "demo skill"): string {
    const skillFolder = join(parent, "skills", name);
    mkdirSync(skillFolder, { recursive: true });
    writeFileSync(join(skillFolder, "SKILL.md"), skillText);
    return skillFolder;
}

function buildBody(typedText: string, workingFolder: string, pluginCacheRoot = join(createFolder(), "no cache")): string {
    const instructions = generateInstructionsFile(typedText, workingFolder, pluginCacheRoot);
    const isStopped = instructions.stopBody !== "";
    if (isStopped)
        return instructions.stopBody;
    return readFileSync(instructions.instructionsPath, "utf8");
}

function getInstructionsPath(repo: string): string {
    return join(repo, ".claude_hooks", "skill-body-emitter", "demo skill-instructions.md");
}

// The program reads the model of the chat from the chat log in the home folder.
function writeChatLog(home: string, model: string): void {
    const projectFolder = join(home, ".claude", "projects", "demo");
    mkdirSync(projectFolder, { recursive: true });
    writeFileSync(join(projectFolder, `${SESSION_ID}.jsonl`), `${JSON.stringify({ type: "assistant", message: { model } })}\n`);
}

function runProgram(repo: string, skillFolder: string, model: string): string {
    const home = createFolder();
    writeChatLog(home, model);
    const result = spawnSync("bun", [EMITTER, SESSION_ID], { cwd: repo, input: `${skillFolder}\n`, env: { ...process.env, HOME: home }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function getBackupPath(repo: string, name = "demo skill"): string {
    return join(repo, ".claude_hooks", "skill-body-emitter", `${name}-SKILL.md`);
}

function getNewBodyPath(repo: string, name = "demo skill"): string {
    return join(repo, ".claude_hooks", "skill-body-emitter", `${name}-new-body.md`);
}

function createPlugin(folder: string): void {
    mkdirSync(join(folder, ".claude-plugin"), { recursive: true });
    writeFileSync(join(folder, ".claude-plugin", "plugin.json"), "{}\n");
}

function readSection(body: string, heading: string, nextHeading: string): string {
    return body.slice(body.indexOf(`\n${heading}\n`), body.indexOf(`\n${nextHeading}\n`));
}

function assertNewSkillBlock(body: string, scriptPath: string): void {
    const section = body.slice(body.indexOf("\n## New SKILL.md\n"));
    const blockLines: string[] = [];
    for (const match of section.matchAll(/^bun ".*$/gm))
        blockLines.push(match[0]);
    assert.deepEqual(blockLines, [`bun "${scriptPath}" <<'HEREDOC'`], section);
    const entries: string[] = [];
    for (const match of section.matchAll(/Bash\(bun [^`]*\)/g))
        entries.push(match[0]);
    assert.deepEqual(entries, [`Bash(bun "${scriptPath}" *)`], section);
}

function assertStopped(body: string, repo: string, reasonPath: string): void {
    assert.ok(!body.includes(FULL_BODY_MARK), body);
    assert.ok(body.includes(reasonPath), body);
    assert.ok(!existsSync(join(repo, ".claude_hooks")), body);
    assert.ok(!existsSync(join(repo, ".gitignore")), body);
}

function readPrintedCommand(body: string, start: string): string {
    for (const line of body.split("\n")) {
        const startIndex = line.indexOf(start);
        const isFound = startIndex !== -1;
        if (isFound)
            return line.slice(startIndex).split("`")[0]!;
    }
    throw new Error(`no printed command starts with ${start}:\n${body}`);
}

function executeShell(command: string): string {
    const result = spawnSync("bash", ["-c", command], { encoding: "utf8" });
    assert.equal(result.status, 0, `${command}\n${result.stderr}`);
    return result.stdout;
}

test("test_no_typed_path_gives_the_stop_body", { timeout: 30000 }, () => {
    // the user types only an empty line
    const repo = createRepo();
    // the body says stop, and nothing is copied or changed
    assertStopped(buildBody("\n", repo), repo, "");
});

test("test_path_that_does_not_exist_gives_the_stop_body", { timeout: 30000 }, () => {
    // the user types a path with no folder behind it
    const repo = createRepo();
    // the stop body names the full path
    assertStopped(buildBody("missing/skill", repo), repo, join(repo, "missing", "skill"));
});

test("test_folder_without_a_skill_file_gives_the_stop_body", { timeout: 30000 }, () => {
    // a folder exists, with no SKILL.md in it
    const repo = createRepo();
    mkdirSync(join(repo, "empty"));
    // the stop body names the folder
    assertStopped(buildBody("empty", repo), repo, join(repo, "empty"));
});

test("test_a_file_that_is_not_the_skill_file_gives_the_stop_body", { timeout: 30000 }, () => {
    // the user types the path of another file
    const repo = createRepo();
    writeFileSync(join(repo, "notes.md"), "text\n");
    // the stop body names that file
    assertStopped(buildBody("notes.md", repo), repo, join(repo, "notes.md"));
});

test("test_skill_in_the_plugin_cache_gives_the_stop_body", { timeout: 30000 }, () => {
    // a skill is below the plugin cache folder
    const repo = createRepo();
    const skillFolder = createSkill(join(repo, "plugins", "cache", "p"), COMPUTING_SKILL);
    // the stop body names the skill folder
    assertStopped(buildBody(skillFolder, repo, join(repo, "plugins", "cache")), repo, skillFolder);
});

test("test_link_into_the_plugin_cache_gives_the_stop_body", { timeout: 30000 }, () => {
    // a link outside the cache points to a skill inside the cache
    const repo = createRepo();
    const cacheRoot = createFolder();
    const link = join(repo, "linked");
    symlinkSync(createSkill(cacheRoot, COMPUTING_SKILL), link);
    // the link stops too
    assertStopped(buildBody(link, repo, cacheRoot), repo, link);
});

test("test_skill_that_already_runs_the_emitter_gives_the_stop_body", { timeout: 30000 }, () => {
    // SKILL.md holds a block that runs the emitter
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\nname: demo\n---\n```!\nbun \"${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts\"\n```\n");
    // the skill is already converted
    assertStopped(buildBody(skillFolder, repo), repo, skillFolder);
});

test("test_emitter_file_that_the_skill_does_not_run_gives_the_stop_body", { timeout: 30000 }, () => {
    // a script file exists, but SKILL.md does not run it
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    writeFileSync(join(skillFolder, "SkillBodyEmitter.ts"), "export {};\n");
    // the stop body names the script file
    assertStopped(buildBody(skillFolder, repo), repo, join(skillFolder, "SkillBodyEmitter.ts"));
});

test("test_emitter_name_in_prose_does_not_stop", { timeout: 30000 }, () => {
    // SKILL.md only talks about the script name
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\nname: demo\n---\nA `SkillBodyEmitter.ts` file is a script. !`date`\n");
    // the full body comes
    assert.ok(buildBody(skillFolder, repo).includes(FULL_BODY_MARK));
});

test("test_skill_with_nothing_to_compute_gives_the_stop_body", { timeout: 30000 }, () => {
    // the only ${...} is in the frontmatter, so the skill text has nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, PLAIN_SKILL);
    // the body says stop, and nothing is copied or changed
    assertStopped(buildBody(skillFolder, repo), repo, join(skillFolder, "SKILL.md"));
});

test("test_the_nothing_to_compute_body_names_the_force_command", { timeout: 30000 }, () => {
    // a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, PLAIN_SKILL);
    // the stop body gives the command that converts the skill anyway
    assert.ok(buildBody(skillFolder, repo).includes(`/skill-body-emitter ${skillFolder} --force`));
});

test("test_force_gives_the_full_body_for_a_skill_with_nothing_to_compute", { timeout: 30000 }, () => {
    // a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, PLAIN_SKILL);
    // --force after or before the path, with or without quotes
    for (const typedText of [`${skillFolder} --force`, `--force ${skillFolder}`, `"${skillFolder}"  --force\n`]) {
        const body = buildBody(typedText, repo);
        // the full body comes, and the copy is made
        assert.ok(body.includes(FULL_BODY_MARK), body);
        assert.ok(existsSync(getBackupPath(repo)), typedText);
    }
});

test("test_force_does_not_pass_the_other_stop_checks", { timeout: 30000 }, () => {
    // a script file exists, but SKILL.md does not run it
    const repo = createRepo();
    const skillFolder = createSkill(repo, PLAIN_SKILL);
    writeFileSync(join(skillFolder, "SkillBodyEmitter.ts"), "export {};\n");
    // the stop stays, with --force and with --force alone
    assertStopped(buildBody(`${skillFolder} --force`, repo), repo, join(skillFolder, "SkillBodyEmitter.ts"));
    assertStopped(buildBody("--force", repo), repo, "");
});

test("test_backup_is_equal_to_the_skill_file_byte_for_byte", { timeout: 30000 }, () => {
    // SKILL.md has Windows line ends, a non-ASCII letter, trailing spaces and no last line break
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\r\nname: demo\r\n---\r\ncafé !`date`  \r\nno last line break");
    // run the build
    buildBody(skillFolder, repo);
    // the copy has the same bytes
    assert.deepEqual(readFileSync(getBackupPath(repo)), readFileSync(join(skillFolder, "SKILL.md")));
});

test("test_two_runs_add_the_gitignore_line_one_time", { timeout: 30000 }, () => {
    // .gitignore exists with no last line break
    const repo = createRepo();
    writeFileSync(join(repo, ".gitignore"), "node_modules");
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    // run the build two times
    buildBody(skillFolder, repo);
    buildBody(skillFolder, repo);
    // the new line is there one time, on its own line
    assert.equal(readFileSync(join(repo, ".gitignore"), "utf8"), "node_modules\n.claude_hooks/skill-body-emitter/\n");
});

test("test_second_run_writes_the_new_skill_text_to_the_backup", { timeout: 30000 }, () => {
    // a first run makes the copy
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    buildBody(skillFolder, repo);
    // SKILL.md changes, then a second run
    writeFileSync(join(skillFolder, "SKILL.md"), `${COMPUTING_SKILL}changed\n`);
    buildBody(skillFolder, repo);
    // the copy holds the new text
    assert.equal(readFileSync(getBackupPath(repo), "utf8"), `${COMPUTING_SKILL}changed\n`);
});

test("test_every_printed_path_of_an_existing_file_exists", { timeout: 30000 }, () => {
    // build the body for a skill
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    const body = buildBody(skillFolder, repo);
    // collect each full path between backticks
    const paths: string[] = [];
    for (const match of body.matchAll(/`(\/[^`\n]+)`/g))
        paths.push(match[1]!);
    // the example file, the target files and the backup are named
    assert.ok(paths.includes(join(import.meta.dirname, "example", "SKILL-old.md")), body);
    assert.ok(paths.includes(join(skillFolder, "SKILL.md")), body);
    assert.ok(paths.includes(join(skillFolder, "SkillBodyEmitter.ts")), body);
    assert.ok(paths.includes(getBackupPath(repo)), body);
    // the conversion has not written these files yet
    const newFiles = [join(skillFolder, "SkillBodyEmitter.ts"), join(skillFolder, "SkillBodyEmitter.test.ts"), getNewBodyPath(repo)];
    for (const path of paths) {
        const isNewFile = newFiles.includes(path);
        if (!isNewFile)
            assert.ok(existsSync(path), path);
    }
});

test("test_printed_copy_command_puts_the_skill_file_back", { timeout: 30000 }, () => {
    // the folder name has a quote, a dollar sign and backticks
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL, "it's $HOME `x`");
    const body = buildBody(skillFolder, repo);
    // SKILL.md breaks, then run the printed copy command
    writeFileSync(join(skillFolder, "SKILL.md"), "broken\n");
    const copyCommand = body.slice(body.indexOf("cp '")).split("\n")[0]!;
    executeShell(copyCommand.slice(0, copyCommand.lastIndexOf("'") + 1));
    // the old text is back
    assert.equal(readFileSync(join(skillFolder, "SKILL.md"), "utf8"), COMPUTING_SKILL);
});

test("test_instructions_file_removes_nothing", { timeout: 30000 }, () => {
    // the notes of the program own the cleanup, so the backup stays until the work is checked
    const repo = createRepo();
    const body = buildBody(createSkill(repo, COMPUTING_SKILL), repo);
    assert.ok(!body.includes("rm '"), body);
    assert.ok(!body.includes("rm -f '"), body);
});

for (const model of ["claude-opus-5-5", "claude-fable-5-2"]) {
    test(`test_${model}_chat_is_told_to_use_a_helper`, { timeout: 30000 }, () => {
        // run the program in a chat of this model
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
        // the note names the file and a helper
        assert.ok(note.includes(getInstructionsPath(repo)), note);
        assert.ok(note.includes(HELPER_MARK), note);
    });
}

for (const model of ["claude-sonnet-5-5", "claude-opus-4-8", "claude-haiku-5-5"]) {
    test(`test_${model}_chat_is_told_to_follow_the_file_itself`, { timeout: 30000 }, () => {
        // run the program in a chat of this model
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
        // the note names the file and no helper
        assert.ok(note.includes(getInstructionsPath(repo)), note);
        assert.ok(!note.includes(HELPER_MARK), note);
    });
}

for (const model of ["claude-opus-5-5", "claude-sonnet-5-5"]) {
    test(`test_the_remove_command_for_${model}_removes_both_files`, { timeout: 30000 }, () => {
        // run the program, which writes both files
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
        assert.ok(existsSync(getInstructionsPath(repo)) && existsSync(getBackupPath(repo)), note);
        // run the printed remove command, with no new body file
        executeShell(readPrintedCommand(note, "rm -f '"));
        // both files are gone
        assert.ok(!existsSync(getInstructionsPath(repo)), note);
        assert.ok(!existsSync(getBackupPath(repo)), note);
    });
}

test("test_chat_with_no_chat_log_yet_is_told_to_use_a_helper", { timeout: 30000 }, () => {
    // the first message of a chat: the projects folder exists, but this chat has no log
    const repo = createRepo();
    const home = createFolder();
    mkdirSync(join(home, ".claude", "projects", "demo"), { recursive: true });
    const result = spawnSync("bun", [EMITTER, SESSION_ID], { cwd: repo, input: `${createSkill(repo, COMPUTING_SKILL)}\n`, env: { ...process.env, HOME: home }, encoding: "utf8" });
    // the run works and names a helper
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(HELPER_MARK), result.stdout);
});

test("test_a_stopped_run_prints_the_stop_body_and_writes_no_file", { timeout: 30000 }, () => {
    // run the program on a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, PLAIN_SKILL);
    // the stop body comes back as the output
    assertStopped(runProgram(repo, skillFolder, "claude-opus-5-5"), repo, join(skillFolder, "SKILL.md"));
});

test("test_printed_search_command_finds_a_file_that_names_the_skill", { timeout: 30000 }, () => {
    // a test file names the skill
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    writeFileSync(join(repo, "reader.test.ts"), "read('skills/demo skill/SKILL.md');\n");
    const body = buildBody(skillFolder, repo);
    // the printed search command lists that file
    assert.ok(executeShell(readPrintedCommand(body, "rg -n ")).includes("reader.test.ts"));
});

test("test_skill_in_a_plugin_gets_the_plugin_folder_in_the_chat_command", { timeout: 30000 }, () => {
    // the skill is inside a plugin folder
    const repo = createRepo();
    mkdirSync(join(repo, "plugin", ".claude-plugin"), { recursive: true });
    writeFileSync(join(repo, "plugin", ".claude-plugin", "plugin.json"), "{}\n");
    const body = buildBody(createSkill(join(repo, "plugin"), COMPUTING_SKILL), repo);
    // the chat command names that plugin folder
    assert.ok(readPrintedCommand(body, "tmux new-session ").includes(`--plugin-dir '${join(repo, "plugin")}'`), body);
});

test("test_skill_outside_a_plugin_gets_no_plugin_folder_in_the_chat_command", { timeout: 30000 }, () => {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, COMPUTING_SKILL), repo);
    // the chat command has no plugin flag
    assert.ok(!readPrintedCommand(body, "tmux new-session ").includes("--plugin-dir"), body);
});

test("test_all_typed_path_forms_name_the_same_skill", { timeout: 30000 }, () => {
    // build the body with the full folder path
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    const expectedBody = buildBody(skillFolder, repo);
    // each other way to type the same skill gives the same body
    const typedForms = [`${skillFolder}/`, `${skillFolder}/SKILL.md`, "skills/demo skill", "./skills/demo skill/SKILL.md", `"${skillFolder}"`, `'skills/demo skill'`, `  ${skillFolder}  \n`];
    for (const typedText of typedForms)
        assert.equal(buildBody(typedText, repo), expectedBody, typedText);
});

test("test_program_reads_the_typed_path_from_stdin_and_expands_the_home_folder", { timeout: 30000 }, () => {
    // run the script as a program, with a temporary home folder
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    writeChatLog(repo, "claude-sonnet-5-5");
    const result = spawnSync("bun", [EMITTER, SESSION_ID], { cwd: createFolder(), input: "~/skills/demo skill\n", env: { ...process.env, HOME: repo }, encoding: "utf8" });
    // it finds the skill and makes the copy
    assert.equal(result.status, 0, result.stderr);
    assert.ok(readFileSync(getInstructionsPath(repo), "utf8").includes(join(skillFolder, "SKILL.md")), result.stdout);
    assert.ok(existsSync(getBackupPath(repo)));
});

test("test_skill_outside_a_git_repository_throws", { timeout: 30000 }, () => {
    // the skill is in a folder with no git repository
    const skillFolder = createSkill(createFolder(), COMPUTING_SKILL);
    // the build throws and says why
    assert.throws(() => buildBody(skillFolder, dirname(skillFolder)), /git repository/);
});

test("test_body_holds_no_relative_example_path_and_no_tilde_fence", { timeout: 30000 }, () => {
    // build a full body
    const repo = createRepo();
    const body = buildBody(createSkill(repo, COMPUTING_SKILL), repo);
    // none of the old forms is left
    for (const text of ["./example", "../handoff-state", "~~~", "SKILLNAMEEOF"])
        assert.ok(!body.includes(text), text);
});

test("test_printed_test_lines_run_and_collect_the_other_commands", { timeout: 30000 }, () => {
    // build the body for a skill
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    const body = buildBody(skillFolder, repo);
    // write the files that exist after the conversion
    writeFileSync(join(skillFolder, "SkillBodyEmitter.ts"), "process.stdout.write('ok');\n");
    writeFileSync(join(skillFolder, "SKILL.md"), "allowed-tools: Bash(bun \"${CLAUDE_PLUGIN_ROOT}/SkillBodyEmitter.ts\" *), Bash(bun \"${CLAUDE_SKILL_DIR}/other.ts\" *)\n");
    // run the printed lines as a test file would
    const printedLines = body.split("```ts\nconst pluginRoot")[1]!.split("\n```")[0]!;
    const testFile = join(repo, "printed.ts");
    writeFileSync(testFile, `import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const pluginRoot${printedLines}
console.log(JSON.stringify(commands));
`);
    const result = spawnSync("bun", [testFile], { encoding: "utf8" });
    // the lines run, and leave out the entry of the script itself
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), ["bun \"${CLAUDE_SKILL_DIR}/other.ts\""]);
});

test("test_skill_file_block_matches_its_allowed_tools_entry_and_runs", { timeout: 30000 }, () => {
    // read the permission entry and the block of this skill
    const skillText = readFileSync(join(import.meta.dirname, "SKILL.md"), "utf8");
    const allowedStart = /allowed-tools: Bash\((.+) \*\)\n/.exec(skillText)![1]!;
    const block = /```!\n([\s\S]*?)\n```/.exec(skillText)![1]!;
    // the block starts with the allowed command
    assert.ok(block.startsWith(`${allowedStart} `), block);
    // run the block as Claude Code does, with a path that does not exist
    const missingPath = join(createFolder(), "missing");
    const result = spawnSync("bash", ["-c", block.replace("$ARGUMENTS", missingPath)], { env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT }, encoding: "utf8" });
    // the script runs and names the path
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes(missingPath), result.stdout);
});

test("test_the_steps_name_the_full_path_of_the_new_test_file", { timeout: 30000 }, () => {
    // build a full body
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    // the test file is named with its full path
    assert.ok(buildBody(skillFolder, repo).includes(`\`${join(skillFolder, "SkillBodyEmitter.test.ts")}\``));
});

test("test_printed_diff_command_shows_the_change_from_the_old_skill_to_the_new_body", { timeout: 30000 }, () => {
    // the folder name has a quote and a dollar sign
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL, "it's $HOME");
    const body = buildBody(skillFolder, repo);
    // save a new body where the steps say
    writeFileSync(getNewBodyPath(repo, "it's $HOME"), "The date is today.\n");
    // run the printed command: git diff exits with 1 when the files differ
    const result = spawnSync("bash", ["-c", readPrintedCommand(body, "git diff --no-index ")], { encoding: "utf8" });
    assert.equal(result.status, 1, result.stderr);
    assert.ok(result.stdout.includes("+The date is today."), result.stdout);
});

for (const model of ["claude-opus-5-5", "claude-sonnet-5-5"]) {
    test(`test_the_remove_command_for_${model}_removes_the_new_body_file`, { timeout: 30000 }, () => {
        // run the program, then save a new body as the conversion does
        const repo = createRepo();
        const note = runProgram(repo, createSkill(repo, COMPUTING_SKILL), model);
        writeFileSync(getNewBodyPath(repo), "new body\n");
        // run the printed remove command
        executeShell(readPrintedCommand(note, "rm -f '"));
        // the new body file is gone
        assert.ok(!existsSync(getNewBodyPath(repo)), note);
    });
}

test("test_the_test_rules_name_the_script_to_run", { timeout: 30000 }, () => {
    // build a full body
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    // the test rules name the script of the target skill
    const testRules = readSection(buildBody(skillFolder, repo), "## Test rules", "## Script rules");
    assert.ok(testRules.includes(`\`${join(skillFolder, "SkillBodyEmitter.ts")}\``), testRules);
});

test("test_skill_outside_a_plugin_gets_only_the_skill_folder_block", { timeout: 30000 }, () => {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, COMPUTING_SKILL), repo);
    // one block and one entry, both with the skill folder name of Claude Code
    assertNewSkillBlock(body, "${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts");
});

test("test_plugin_skill_gets_only_the_plugin_block_with_its_real_folder", { timeout: 30000 }, () => {
    // the skill is two folders below skills/, and the names have spaces
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const body = buildBody(createSkill(join(repo, "plugin", "skills", "a group"), COMPUTING_SKILL), repo);
    // one block and one entry, both with the folder path below the plugin
    assertNewSkillBlock(body, "${CLAUDE_PLUGIN_ROOT}/skills/a group/skills/demo skill/SkillBodyEmitter.ts");
});

test("test_skill_folder_that_is_the_plugin_folder_gets_no_extra_slash", { timeout: 30000 }, () => {
    // the plugin file is in the skill folder itself
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    createPlugin(skillFolder);
    // the path has one slash
    assertNewSkillBlock(buildBody(skillFolder, repo), "${CLAUDE_PLUGIN_ROOT}/SkillBodyEmitter.ts");
});

// Runs the printed test lines and returns the copy folder, as a path below the copy of the plugin.
function runPrintedCopyFolder(body: string, repo: string, skillFolder: string): string {
    writeFileSync(join(skillFolder, "SkillBodyEmitter.ts"), "process.stdout.write('ok');\n");
    const printedLines = body.split("```ts\nconst pluginRoot")[1]!.split("\n```")[0]!;
    const testFile = join(repo, "printed.ts");
    writeFileSync(testFile, `import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
const pluginRoot${printedLines}
process.stdout.write(relative(pluginRoot, skillFolder));
`);
    const result = spawnSync("bun", [testFile], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function assertRootNameAfterTheTestLines(body: string, presentName: string, absentName: string): void {
    const testRules = readSection(body, "## Test rules", "## Script rules");
    const afterTheLines = testRules.split("```ts\nconst pluginRoot")[1]!.split("\n```")[1]!;
    assert.ok(afterTheLines.includes(`\`\${${presentName}}\``), afterTheLines);
    assert.ok(!afterTheLines.includes(`\`\${${absentName}}\``), afterTheLines);
}

test("test_plugin_skill_test_lines_copy_the_skill_to_its_real_folder", { timeout: 30000 }, () => {
    // the skill is two folders below skills/, and the names have spaces
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const skillFolder = createSkill(join(repo, "plugin", "skills", "a group"), COMPUTING_SKILL);
    // the printed lines use the same folder path below the plugin
    assert.equal(runPrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "skills/a group/skills/demo skill");
});

test("test_plugin_folder_skill_test_lines_copy_the_skill_to_the_plugin_root", { timeout: 30000 }, () => {
    // the plugin file is in the skill folder itself
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    createPlugin(skillFolder);
    // the copy folder is the copy of the plugin
    assert.equal(runPrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "");
});

test("test_skill_outside_a_plugin_test_lines_copy_the_skill_below_skills", { timeout: 30000 }, () => {
    // the skill is in no plugin
    const repo = createRepo();
    const skillFolder = createSkill(repo, COMPUTING_SKILL);
    // the copy folder is skills/<name>
    assert.equal(runPrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "skills/demo skill");
});

test("test_plugin_skill_gets_the_plugin_root_name_after_the_test_lines", { timeout: 30000 }, () => {
    // the skill is in a plugin
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const body = buildBody(createSkill(join(repo, "plugin"), COMPUTING_SKILL), repo);
    // the plugin root is the name to replace
    assertRootNameAfterTheTestLines(body, "CLAUDE_PLUGIN_ROOT", "CLAUDE_SKILL_DIR");
});

test("test_skill_outside_a_plugin_gets_the_skill_folder_name_after_the_test_lines", { timeout: 30000 }, () => {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, COMPUTING_SKILL), repo);
    // the skill folder is the name to replace
    assertRootNameAfterTheTestLines(body, "CLAUDE_SKILL_DIR", "CLAUDE_PLUGIN_ROOT");
});
