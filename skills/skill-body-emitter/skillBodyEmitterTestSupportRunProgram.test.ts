import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assertStopped, createRepo, createSkill, getBackupPath, getComputingSkill, getInstructionsPath, getPlainSkill, runProgram } from "./skillBodyEmitterTestSupport.ts";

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
    test("test_run_program_stops_for_a_plain_skill", { timeout: 30000 }, assertRunProgramStopsForAPlainSkill);
    test("test_run_program_writes_the_instructions_file_for_a_computing_skill", { timeout: 30000 }, assertRunProgramWritesTheInstructionsFileForAComputingSkill);
    test("test_run_program_makes_the_backup_copy", { timeout: 30000 }, assertRunProgramMakesTheBackupCopy);
}

if (import.meta.main) {
    main();
}
