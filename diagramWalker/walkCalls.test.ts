import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EndKind, StopKind } from "./walkSteps.ts";
import { executeRunFileNextStep, executeRunFileToStop } from "./walkCalls.ts";
import { createCallerRunFile, createCallFolder } from "./walkCallTestHelpers.ts";

test("test_call_block_walks_into_the_called_diagram_with_only_the_passed_values", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    runFile[0].savedValues.secret = ["hidden"];
    const stop = executeRunFileToStop(runFile);
    assert.deepEqual([stop.kind, stop.blockId, runFile.length], [StopKind.Agent, "B_INNER", 2]);
    assert.deepEqual(runFile[1].savedValues, { repoFolder: ["/r"] });
    assert.equal(runFile[0].currentBlock, "B_CALL");
});

test("test_exit_complete_of_the_called_diagram_returns_only_the_named_values_to_the_caller", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    executeRunFileToStop(runFile);
    executeRunFileNextStep(runFile, "B_INNER", undefined, { values: { fixedList: ["a"] } });
    const stop = executeRunFileNextStep(runFile, "Q_OK", "Yes");
    assert.deepEqual([stop.kind, stop.endKind, stop.instruction, runFile.length], [StopKind.Exit, EndKind.Complete, "Done a", 1]);
    assert.deepEqual(runFile[0].savedValues, { repoFolder: ["/r"], lastCallEnd: ["complete"], lastCallResult: ["Made a"], fixedList: ["a"] });
});

test("test_exit_stopped_of_the_called_diagram_returns_with_the_end_kind_stopped_and_the_caller_goes_on", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    executeRunFileToStop(runFile);
    executeRunFileNextStep(runFile, "B_INNER", undefined, { values: { fixedList: ["a"] } });
    const stop = executeRunFileNextStep(runFile, "Q_OK", "No");
    assert.deepEqual([stop.endKind, stop.blockId, stop.instruction, runFile[0].savedValues.lastCallEnd], [EndKind.Stopped, "B_EXIT_STOPPED", "Stopped Failed a", ["stopped"]]);
});

test("test_next_looks_only_at_the_last_state_of_the_run_file", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    executeRunFileToStop(runFile);
    function executeCallBlockName(): void {
        executeRunFileNextStep(runFile, "B_CALL");
    }
    assert.throws(executeCallBlockName, /The diagram has no block named B_CALL/);
});

test("test_call_block_throws_for_a_passed_value_that_the_caller_does_not_have", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    delete runFile[0].savedValues.repoFolder;
    function executeCallWithNoValue(): void {
        executeRunFileToStop(runFile);
    }
    assert.throws(executeCallWithNoValue, /no saved value named repoFolder/);
});

test("test_the_none_fit_exit_of_the_called_diagram_returns_to_the_caller_with_the_reason_in_the_result", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    executeRunFileToStop(runFile);
    executeRunFileNextStep(runFile, "B_INNER", undefined, { values: { fixedList: ["a"] } });
    const stop = executeRunFileNextStep(runFile, "Q_OK", "None of these fit", { reason: "odd" });
    assert.deepEqual([stop.endKind, stop.instruction], [EndKind.Stopped, "Stopped No fit odd"]);
});
