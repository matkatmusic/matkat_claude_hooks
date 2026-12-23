import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseDiagram } from "./parseDiagram.ts";
import { createWalkState } from "./walkState.ts";
import { EndKind, executeNextStep, executeWalkToStop, StopKind } from "./walkSteps.ts";
import { executeRunFileToStop } from "./walkCalls.ts";
import { buildDiagramText, buildPromptNote, createWalkFolder, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { createCallFolder, createCallerRunFile } from "./walkCallTestHelpers.ts";
import { createCompleteExitBlock, createDisabledAskBlocks, createDisabledCheckBlocks, createDisabledCommandBlock, createStartBlock, createStoppedExitBlock, getYesNoEdges, walkBlocksToStop } from "./walkStepsDisabledTestHelpers.ts";

test("test_disabled_decision_with_a_check_takes_its_route_yes_while_the_check_would_give_no", () => {
    const listBlock: TestBlock = { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a<br/>limit: 5<br/>saves: items" };
    const blocks = [createStartBlock(), listBlock, ...createDisabledCheckBlocks("items is empty", "Q_Y"), createCompleteExitBlock(), createStoppedExitBlock()];
    const { stop, printedLines } = walkBlocksToStop(blocks, [["B_START", "B_LIST"], ["B_LIST", "Q_CHECK"], ...getYesNoEdges()]);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Complete]);
    assert.equal(printedLines.length, 1);
    assert.ok(printedLines[0].includes("Q_CHECK"));
    assert.ok(printedLines[0].includes("Q_Y"));
});

test("test_disabled_decision_with_an_ask_line_does_not_stop_for_the_agent", () => {
    const blocks = [createStartBlock(), ...createDisabledAskBlocks("Q_N"), createCompleteExitBlock(), createStoppedExitBlock()];
    const edges = [["B_START", "Q_ASK"], ["Q_ASK", "Q_Y"], ["Q_ASK", "Q_N"], ["Q_ASK", "Q_NONE"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_EXIT_STOPPED"], ["Q_NONE", "B_EXIT_STOPPED"]];
    const { stop } = walkBlocksToStop(blocks, edges);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Stopped]);
});

test("test_disabled_decision_directly_after_a_disabled_command_takes_its_route", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS", "items"), ...createDisabledCheckBlocks("items is empty", "Q_N"), createCompleteExitBlock(), createStoppedExitBlock()];
    const { stop, state } = walkBlocksToStop(blocks, [["B_START", "B_DIS"], ["B_DIS", "Q_CHECK"], ...getYesNoEdges()]);
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Stopped]);
    assert.deepEqual(state.savedValues.items, []);
});

test("test_disabled_decision_counts_as_a_visit_and_a_visit_limit_decision_routed_to_no_does_not_end_the_loop", () => {
    const agentBlock: TestBlock = { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Work") };
    const blocks = [createStartBlock(), agentBlock, ...createDisabledCheckBlocks("visits to Q_CHECK reach 2", "Q_N"), createCompleteExitBlock(), createStoppedExitBlock()];
    const edges = [["B_START", "B_WORK"], ["B_WORK", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_WORK"]];
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildDiagramText(blocks, edges));
    const state = createWalkState("/d.mmd", diagram.enterId);
    executeWalkToStop(diagram, state, folder);
    for (let passNumber = 0; passNumber < 4; passNumber++) {
        const stop = executeNextStep(diagram, state, folder, "B_WORK");
        assert.equal(stop.kind, StopKind.Agent);
    }
    assert.equal(state.visitCounts.Q_CHECK, 4);
});

test("test_loop_of_only_disabled_blocks_routed_back_never_ends", () => {
    const blocks = [createStartBlock(), createDisabledCommandBlock("B_DIS", "items"), ...createDisabledCheckBlocks("visits to Q_CHECK reach 2", "Q_N"), createCompleteExitBlock(), createStoppedExitBlock()];
    const edges = [["B_START", "B_DIS"], ["B_DIS", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_DIS"]];
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildDiagramText(blocks, edges));
    const state = createWalkState("/d.mmd", diagram.enterId);
    // The walker no longer prints each disabled block, so the test counts the reads of blocks to end the endless walk.
    // let printedLineCount = 0;
    // const originalLog = console.log;
    // console.log = () => {
    //     printedLineCount++;
    //     if (printedLineCount === 100)
    //         throw new Error("the walk is still running after 100 passes");
    // };
    // try {
    //     assert.throws(() => executeWalkToStop(diagram, state, folder), /still running after 100 passes/);
    // } finally {
    //     console.log = originalLog;
    // }
    let blockReadCount = 0;
    diagram.blocks = new Proxy(diagram.blocks, {
        get(blocks, blockId) {
            blockReadCount++;
            if (blockReadCount === 1000)
                throw new Error("the walk is still running after 1000 block reads");
            return blocks[blockId as string];
        },
    });
    assert.throws(() => executeWalkToStop(diagram, state, folder), /still running after 1000 block reads/);
    assert.ok(state.visitCounts.Q_CHECK > 20);
});

test("test_disabled_last_call_decision_takes_its_route_yes_while_the_called_diagram_stopped", () => {
    const { folder, callerPath } = createCallFolder();
    const calleeBlocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Failed", note: "result: Failed" },
    ];
    writeFileSync(join(folder, "callee.mmd"), buildDiagramText(calleeBlocks, [["B_START", "B_EXIT_STOPPED"]]));
    const callerBlocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_CALL", className: "Call", label: "Call", note: "call: callee.mmd<br/>passes: repoFolder" },
        ...createDisabledCheckBlocks("last 'call:' exited through its Exit-complete block", "Q_Y"),
        createCompleteExitBlock(),
        createStoppedExitBlock(),
    ];
    writeFileSync(callerPath, buildDiagramText(callerBlocks, [["B_START", "B_CALL"], ["B_CALL", "Q_CHECK"], ...getYesNoEdges()]));
    const stop = executeRunFileToStop(createCallerRunFile(callerPath));
    assert.deepEqual([stop.kind, stop.endKind], [StopKind.Exit, EndKind.Complete]);
});

test("test_disabled_decision_with_no_route_throws", () => {
    const blocks = [createStartBlock(), ...createDisabledCheckBlocks("items is empty", undefined), createCompleteExitBlock(), createStoppedExitBlock()];
    assert.throws(() => walkBlocksToStop(blocks, [["B_START", "Q_CHECK"], ...getYesNoEdges()]), /Q_CHECK.*routeWhenDisabled/);
});

test("test_disabled_decision_with_a_route_to_a_block_that_does_not_exist_throws", () => {
    const blocks = [createStartBlock(), ...createDisabledCheckBlocks("items is empty", "Q_MISSING"), createCompleteExitBlock(), createStoppedExitBlock()];
    assert.throws(() => walkBlocksToStop(blocks, [["B_START", "Q_CHECK"], ...getYesNoEdges()]), /Q_CHECK.*routeWhenDisabled/);
});

test("test_disabled_decision_with_a_route_to_a_choice_of_another_decision_throws", () => {
    const secondBlocks: TestBlock[] = [
        { id: "Q_OTHER", className: "Decision", label: "Other?", note: "check: items is empty" },
        { id: "Q_OTHER_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_OTHER_N", className: "No-path", label: "No" },
    ];
    const blocks = [createStartBlock(), ...createDisabledCheckBlocks("items is empty", "Q_OTHER_Y"), ...secondBlocks, createCompleteExitBlock(), createStoppedExitBlock()];
    const edges = [["B_START", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "Q_OTHER"], ["Q_N", "B_EXIT_STOPPED"], ["Q_OTHER", "Q_OTHER_Y"], ["Q_OTHER", "Q_OTHER_N"], ["Q_OTHER_Y", "B_EXIT_COMPLETE"], ["Q_OTHER_N", "B_EXIT_STOPPED"]];
    assert.throws(() => walkBlocksToStop(blocks, edges), /Q_CHECK.*routeWhenDisabled/);
});
