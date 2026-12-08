// The loop steps of the skill body name the programs that run one lap.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { listLoopSteps } from "./skillBodyLoopSteps.ts";

function listSteps(): string[] {
    return listLoopSteps({ maxHelpers: 4, filesPerAgent: 1, projectTop: "/p", workingFolder: "/p", logPath: "/p/log.json", maxFileLines: 100 });
}

function assertLoopStepsAreFive(): void {
    // one round has five steps
    assert.equal(listSteps().length, 5);
}
test("test_loop_steps_are_five", assertLoopStepsAreFive);

function assertEachNamedProgramExists(programName: string): void {
    // the steps hold the full path of the program, and the file is on disk
    const programPath = `${import.meta.dirname}/${programName}`;
    const stepsText = listSteps().join("\n");
    assert.ok(stepsText.includes(`bun "${programPath}"`));
    assert.ok(existsSync(programPath));
}
test("test_the_start_lap_program_of_the_steps_exists", assertEachNamedProgramExists.bind(null, "startLap.ts"));
test("test_the_rename_program_of_the_steps_exists", assertEachNamedProgramExists.bind(null, "renameExportedFunction.ts"));
test("test_the_check_lap_program_of_the_steps_exists", assertEachNamedProgramExists.bind(null, "checkLap.ts"));
