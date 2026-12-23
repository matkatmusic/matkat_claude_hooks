import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, buildPromptNote } from "./walkDiagramTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";
import { createFolderWithFiles } from "./verifyRunLineTestHelpers.ts";
import { assertHasLine, createCalleeTextWithReturns, createCallerText, createVerifyFolder, findTestBlock, getLastCallCheck, writeDiagramFile } from "./verifyTestHelpers.ts";
import { createCallerBlocks, createCallerEdges, disablePassingBlock, validateCallerBlocks, validateDisabledCallerWithGoodCallee, validatePassingDiagramWithChange } from "./verifyDisabledTestHelpers.ts";

test("test_verifier_counts_a_name_saved_by_a_disabled_command_as_saved_for_a_later_check", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_LIST"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_counts_a_name_saved_by_a_disabled_agent_task_as_saved_for_a_later_command", () => {
    const result = validatePassingDiagramWithChange((blocks) => disablePassingBlock(blocks, "B_FIX"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_counts_two_names_saved_by_a_disabled_agent_task_as_saved_for_a_later_command", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        const agentTask = findTestBlock(blocks, "B_FIX");
        agentTask.note = `${buildPromptNote("Fix {items}")}<br/>saves: fixedList, extraList`;
        agentTask.enabled = false;
        findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts {fixedList}<br/>arg: {extraList}<br/>limit: 5";
    });
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_still_reports_a_name_that_a_disabled_agent_task_does_not_save", () => {
    const result = validatePassingDiagramWithChange((blocks) => {
        const agentTask = findTestBlock(blocks, "B_FIX");
        agentTask.note = buildPromptNote("Fix {items}");
        agentTask.enabled = false;
    });
    assertHasLine(result.problems, "B_CHECK: {fixedList} has no value on every path that leads to this block");
});

test("test_verifier_still_checks_the_run_file_of_a_disabled_command", () => {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_RUN", className: "Command", label: "Run", note: "run: bun missing.ts<br/>limit: 5", enabled: false },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    const folder = createFolderWithFiles([]);
    const diagramPath = join(folder, "diagram.mmd");
    writeFileSync(diagramPath, buildDiagramText(blocks, [["B_START", "B_RUN"], ["B_RUN", "B_EXIT_COMPLETE"]]));
    const result = validateDiagramGrammar(diagramPath);
    assertHasLine(result.problems, "B_RUN: the second word of the run: line must be a source file that exists: missing.ts");
});

test("test_verifier_passes_a_disabled_call_to_a_diagram_file_that_exists", () => {
    // assert.deepEqual(validateDisabledCallerWithGoodCallee(), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateDisabledCallerWithGoodCallee(), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_still_reports_a_disabled_call_to_a_diagram_file_that_does_not_exist", () => {
    const blocks = createCallerBlocks();
    findTestBlock(blocks, "B_CALL").enabled = false;
    assertHasLine(validateCallerBlocks(blocks, undefined).problems, "B_CALL: the call: file callee.mmd does not exist");
});

test("test_verifier_still_checks_the_passes_names_of_a_disabled_call", () => {
    const blocks = createCallerBlocks();
    const callBlock = findTestBlock(blocks, "B_CALL");
    callBlock.enabled = false;
    callBlock.note = "call: callee.mmd<br/>passes: repoFolder, extra";
    assertHasLine(validateCallerBlocks(blocks, createCalleeTextWithReturns()).problems, "B_CALL: the passes: name extra is not in the needs: line of the called diagram");
});

test("test_verifier_still_reports_a_needs_name_that_the_passes_line_of_a_disabled_call_does_not_give", () => {
    const blocks = createCallerBlocks();
    const callBlock = findTestBlock(blocks, "B_CALL");
    callBlock.enabled = false;
    callBlock.note = "call: callee.mmd";
    assertHasLine(validateCallerBlocks(blocks, createCalleeTextWithReturns()).problems, "B_CALL: the called diagram needs repoFolder, and the passes: line does not give it");
});

test("test_verifier_reports_a_disabled_call_to_a_missing_file_inside_a_called_diagram", () => {
    const folder = createVerifyFolder();
    const blocks = createCallerBlocks();
    findTestBlock(blocks, "B_CALL").enabled = false;
    findTestBlock(blocks, "B_CALL").note = "call: missing.mmd<br/>passes: repoFolder";
    const calleePath = writeDiagramFile(folder, "callee.mmd", buildDiagramText(blocks, createCallerEdges()));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, `${calleePath}: B_CALL: the call: file missing.mmd does not exist`);
});
