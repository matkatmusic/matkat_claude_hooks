// The steps of the skill body launch the loop workflow.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { existsSync } from "node:fs";
import { listLoopSteps } from "./skillBodyLoopSteps.ts";
// import { LapActionName } from "./lapAction.ts";

// function listSteps(): string[] {
//     return listLoopSteps({ maxHelpers: 4, filesPerAgent: 1, projectTop: "/p", workingFolder: "/p", logPath: "/p/log.json", maxFileLines: 100 });
// }

// function assertLoopStepsAreFive(): void {
//     // one round has five steps
//     assert.equal(listSteps().length, 5);
// }
// test("test_loop_steps_are_five", assertLoopStepsAreFive);

function assertLoopStepsAreTwo(): void {
    // launch the loop workflow, then report
    assert.equal(listLoopSteps("/p/loop.workflow.js").length, 2);
}
test("test_loop_steps_are_two", assertLoopStepsAreTwo);

function assertFirstStepHoldsOnlyTheScriptPathInput(): void {
    assert.ok(listLoopSteps("/p/loop.workflow.js")[0].includes(`{"scriptPath":"/p/loop.workflow.js"}`));
}
test("test_first_step_holds_the_workflow_input", assertFirstStepHoldsOnlyTheScriptPathInput);

/* The prose loop steps went out of use: the loop is now clearDebtLoop.workflow.js.
function assertLoopStepsAreSix(): void {
    // start, split, phase, check, test, last
    assert.equal(listSteps().length, 6);
}
test("test_loop_steps_are_six", assertLoopStepsAreSix);

function assertStartStepHoldsEachAction(): void {
    // a new action of the lap program needs a route in step 1
    for (const actionName of Object.values(LapActionName))
        assert.ok(listSteps()[0].includes(`\`${actionName}\``), actionName);
}
test("test_start_step_holds_each_action", assertStartStepHoldsEachAction);

function assertStepJumpsTo(stepNumber: number, targets: number[]): void {
    // every "step N" of the text names the right step
    const namedSteps = new Set<number>();
    for (const match of listSteps()[stepNumber - 1].matchAll(/step (\d+)/g))
        namedSteps.add(Number(match[1]));
    assert.deepEqual([...namedSteps].sort(), targets);
}
test("test_start_step_jumps", assertStepJumpsTo.bind(null, 1, [2, 3, 5, 6]));
test("test_split_step_jumps_to_the_check", assertStepJumpsTo.bind(null, 2, [4]));
test("test_phase_step_jumps_to_the_check", assertStepJumpsTo.bind(null, 3, [4]));
test("test_check_step_jumps_to_the_start", assertStepJumpsTo.bind(null, 4, [1]));
test("test_test_step_jumps_to_the_start_or_the_last_step", assertStepJumpsTo.bind(null, 5, [1, 6]));
test("test_last_step_never_starts_a_lap", assertStepJumpsTo.bind(null, 6, [4]));

function assertStepHoldsTheProgram(stepNumber: number, commandEnd: string): void {
    // the programs come in the order of the loop
    assert.ok(listSteps()[stepNumber - 1].includes(`bun "${import.meta.dirname}/${commandEnd}`));
}
test("test_step_1_starts_the_lap", assertStepHoldsTheProgram.bind(null, 1, `startLap.ts" 4 1`));
test("test_step_3_renames", assertStepHoldsTheProgram.bind(null, 3, `renameExportedFunction.ts"`));
test("test_step_4_checks_the_lap", assertStepHoldsTheProgram.bind(null, 4, `checkLap.ts"`));
test("test_step_5_records_failing_tests", assertStepHoldsTheProgram.bind(null, 5, `recordFailingTests.ts"`));
test("test_step_6_makes_the_last_check", assertStepHoldsTheProgram.bind(null, 6, `checkLap.ts" --last`));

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
*/
