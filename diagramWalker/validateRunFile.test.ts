import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validateRunFile } from "./validateRunFile.ts";
import { executeRunFileToStop } from "./walkCalls.ts";
import { createCallerRunFile, createCallFolder } from "./walkCallTestHelpers.ts";

test("test_validate_run_file_passes_for_a_walk_that_stopped_inside_a_call", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    executeRunFileToStop(runFile);
    validateRunFile(runFile);
});

test("test_validate_run_file_throws_with_the_problem_lines_of_a_diagram_that_breaks_a_rule", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    writeFileSync(callerPath, readFileSync(callerPath, "utf8").replace("result: Done {fixedList}", ""));
    function validateBrokenDiagram(): void {
        validateRunFile(runFile);
    }
    assert.throws(validateBrokenDiagram, /B_EXIT_COMPLETE: the class Exit-complete needs a result: line/);
});

test("test_validate_run_file_checks_the_diagram_of_each_state_of_a_walk_inside_a_call", () => {
    const { callerPath, folder } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    executeRunFileToStop(runFile);
    const calleePath = join(folder, "callee.mmd");
    writeFileSync(calleePath, readFileSync(calleePath, "utf8").replace("limit: 5<br/>", ""));
    function validateBrokenCallee(): void {
        validateRunFile(runFile);
    }
    assert.throws(validateBrokenCallee, /B_MAKE: the run: line needs a limit: line/);
});

test("test_validate_run_file_throws_when_the_current_block_is_gone_from_the_diagram", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    runFile[0].currentBlock = "B_GONE";
    function validateGoneBlock(): void {
        validateRunFile(runFile);
    }
    assert.throws(validateGoneBlock, /no longer has the current block B_GONE/);
});

test("test_validate_run_file_throws_when_the_current_block_needs_a_saved_value_that_has_no_value", () => {
    const { callerPath } = createCallFolder();
    const runFile = createCallerRunFile(callerPath);
    runFile[0].currentBlock = "B_CALL";
    delete runFile[0].savedValues.repoFolder;
    function validateMissingValue(): void {
        validateRunFile(runFile);
    }
    assert.throws(validateMissingValue, /block B_CALL needs the saved value repoFolder, and it has no value/);
});
