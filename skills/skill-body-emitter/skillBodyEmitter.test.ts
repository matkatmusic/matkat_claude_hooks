// The emitter checks the skill path, saves a copy of SKILL.md, and prints the steps.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { assertStopped, createFolder, createRepo, createSkill, getBackupPath, getComputingSkill, getEmitterPath, getInstructionsPath, getPlainSkill, getSessionId, runProgram, writeChatLog } from "./skillBodyEmitterTestSupport.ts";

function getPluginRoot(): string {
    return resolve(import.meta.dirname, "../..");
}

function assertStoppedRunPrintsTheStopBodyAndWritesNoFile(): void {
    // run the program on a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    // the stop body comes back as the output
    assertStopped(runProgram(repo, skillFolder, "claude-opus-5-5"), repo, join(skillFolder, "SKILL.md"));
}

function assertProgramReadsTheTypedPathFromStdinAndExpandsTheHomeFolder(): void {
    // run the script as a program, with a temporary home folder
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    writeChatLog(repo, "claude-sonnet-5-5");
    const result = spawnSync("bun", [getEmitterPath(), getSessionId()],{ cwd: createFolder(), input: "~/skills/demo skill\n", env: { ...process.env, HOME: repo }, encoding: "utf8" });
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

test("test_a_stopped_run_prints_the_stop_body_and_writes_no_file", { timeout: 30000 }, assertStoppedRunPrintsTheStopBodyAndWritesNoFile);

test("test_program_reads_the_typed_path_from_stdin_and_expands_the_home_folder", { timeout: 30000 }, assertProgramReadsTheTypedPathFromStdinAndExpandsTheHomeFolder);

test("test_skill_file_block_matches_its_allowed_tools_entry_and_runs", { timeout: 30000 }, assertSkillFileBlockMatchesItsAllowedToolsEntryAndRuns);
