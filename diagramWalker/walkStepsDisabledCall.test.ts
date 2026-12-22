import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { EndKind, StopKind } from "./walkSteps.ts";
import { createCallBlock, createCallerText, createCallFolderWithFiles, createReturningCalleeText, createStoppedCalleeText, walkRunFileWithPrintedLines } from "./walkStepsDisabledCallTestHelpers.ts";

test("test_disabled_call_opens_no_diagram_prints_its_id_and_the_last_call_check_gives_yes", () => {
    const callerText = createCallerText([createCallBlock("B_CALL", "callee.mmd", false)]);
    const { callerPath } = createCallFolderWithFiles({ "caller.mmd": callerText, "callee.mmd": createReturningCalleeText("Exit-stopped") });
    const { stop, runFile, printedLines } = walkRunFileWithPrintedLines(callerPath, {});
    assert.deepEqual([stop.kind, stop.endKind, runFile.length], [StopKind.Exit, EndKind.Complete, 1]);
    assert.equal(printedLines.length, 1);
    assert.ok(printedLines[0].includes("B_CALL"));
});

test("test_disabled_call_saves_an_empty_list_for_each_returns_name_and_an_empty_last_call_result", () => {
    const callerText = createCallerText([createCallBlock("B_CALL", "callee.mmd", false)]);
    const { callerPath } = createCallFolderWithFiles({ "caller.mmd": callerText, "callee.mmd": createReturningCalleeText("Exit-complete") });
    const { runFile } = walkRunFileWithPrintedLines(callerPath, {});
    assert.deepEqual(runFile[0].savedValues.fixedList, []);
    assert.deepEqual(runFile[0].savedValues.lastCallResult, []);
    assert.deepEqual(runFile[0].savedValues.lastCallEnd, ["complete"]);
});

test("test_disabled_call_makes_a_value_that_the_caller_already_holds_empty_when_the_called_diagram_returns_that_name", () => {
    const callerText = createCallerText([createCallBlock("B_CALL", "callee.mmd", false)]);
    const { callerPath } = createCallFolderWithFiles({ "caller.mmd": callerText, "callee.mmd": createReturningCalleeText("Exit-complete") });
    const { runFile } = walkRunFileWithPrintedLines(callerPath, { fixedList: ["old one", "old two"] });
    assert.deepEqual(runFile[0].savedValues.fixedList, []);
});

test("test_disabled_call_does_not_change_a_value_that_the_called_diagram_does_not_return", () => {
    const callerText = createCallerText([createCallBlock("B_CALL", "callee.mmd", false)]);
    const { callerPath } = createCallFolderWithFiles({ "caller.mmd": callerText, "callee.mmd": createReturningCalleeText("Exit-complete") });
    const { runFile } = walkRunFileWithPrintedLines(callerPath, { keptList: ["keep"] });
    assert.deepEqual(runFile[0].savedValues.keptList, ["keep"]);
});

test("test_disabled_call_then_enabled_call_the_check_uses_the_enabled_call", () => {
    const callBlocks = [createCallBlock("B_CALL_OFF", "stopped.mmd", false), createCallBlock("B_CALL_ON", "stopped.mmd", undefined)];
    const files = { "caller.mmd": createCallerText(callBlocks), "stopped.mmd": createStoppedCalleeText() };
    const { callerPath } = createCallFolderWithFiles(files);
    const { stop, printedLines } = walkRunFileWithPrintedLines(callerPath, {});
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Stopped]);
    assert.equal(printedLines.length, 1);
});

test("test_enabled_call_that_stopped_then_disabled_call_the_check_gives_yes", () => {
    const callBlocks = [createCallBlock("B_CALL_ON", "stopped.mmd", undefined), createCallBlock("B_CALL_OFF", "stopped.mmd", false)];
    const files = { "caller.mmd": createCallerText(callBlocks), "stopped.mmd": createStoppedCalleeText() };
    const { callerPath } = createCallFolderWithFiles(files);
    const { stop } = walkRunFileWithPrintedLines(callerPath, {});
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Complete]);
});

test("test_call_with_enabled_true_calls_the_diagram_as_normal", () => {
    const callBlocks = [createCallBlock("B_CALL", "stopped.mmd", true)];
    const files = { "caller.mmd": createCallerText(callBlocks), "stopped.mmd": createStoppedCalleeText() };
    const { callerPath } = createCallFolderWithFiles(files);
    const { stop, printedLines } = walkRunFileWithPrintedLines(callerPath, {});
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Stopped]);
    assert.deepEqual(printedLines, []);
});

test("test_disabled_call_inside_a_called_diagram_gives_the_empty_list_back_to_the_top_caller", () => {
    const middleBlocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        createCallBlock("B_INNER_CALL", "inner.mmd", false),
        { id: "B_EXIT", className: "Exit-complete", label: "End", note: "result: Ended<br/>returns: fixedList" },
    ];
    const middleText = buildDiagramText(middleBlocks, [["B_START", "B_INNER_CALL"], ["B_INNER_CALL", "B_EXIT"]]);
    const files = {
        "caller.mmd": createCallerText([createCallBlock("B_CALL", "middle.mmd", undefined)]),
        "middle.mmd": middleText,
        "inner.mmd": createReturningCalleeText("Exit-complete"),
    };
    const { callerPath } = createCallFolderWithFiles(files);
    const { stop, runFile, printedLines } = walkRunFileWithPrintedLines(callerPath, {});
    assert.deepEqual([stop.kind, stop.endKind, runFile.length], [StopKind.Exit, EndKind.Complete, 1]);
    assert.deepEqual(runFile[0].savedValues.fixedList, []);
    assert.equal(printedLines.length, 1);
    assert.ok(printedLines[0].includes("B_INNER_CALL"));
});

test("test_disabled_call_to_a_diagram_file_that_does_not_exist_throws", () => {
    const callerText = createCallerText([createCallBlock("B_CALL", "missing.mmd", false)]);
    const { callerPath } = createCallFolderWithFiles({ "caller.mmd": callerText });
    assert.throws(() => walkRunFileWithPrintedLines(callerPath, {}), /missing\.mmd/);
});
