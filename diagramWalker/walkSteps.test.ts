import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseDiagram } from "./parseDiagram.ts";
import { createWalkState } from "./walkState.ts";
import { EndKind, executeNextStep, executeWalkToStop, StopKind } from "./walkSteps.ts";
import { buildAgentDiagramText, buildAgentSavesDiagramText, buildAskDiagramText, buildCheckDiagramText, buildDiagramText, buildNoFitDiagramText, buildPromptNote, buildSeenListDiagramText, buildVisitLimitDiagramText, createWalkFolder, getNoopRunNote } from "./walkDiagramTestHelpers.ts";
import { createCallerText, getLastCallCheck } from "./verifyTestHelpers.ts";

test("test_walk_stops_at_the_first_agent_block_with_the_filled_instruction", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix {repoFolder}")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/my repo"];
    const stop = executeWalkToStop(diagram, state, "/");
    assert.deepEqual([stop.kind, stop.blockId, stop.instruction], [StopKind.Agent, "B_WORK", "Fix /my repo"]);
    assert.equal(state.currentBlock, "B_WORK");
});

test("test_walk_saves_the_output_lines_of_a_command_and_fills_many_lines_in_a_do_text", () => {
    const { folder } = createWalkFolder("");
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a b c<br/>limit: 5<br/>saves: items" },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Fix each item:\n{items}") },
    ];
    const diagram = parseDiagram(buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_WORK"]]));
    const state = createWalkState("/d.mmd", diagram.enterId);
    const stop = executeWalkToStop(diagram, state, folder);
    assert.equal(stop.instruction, "Fix each item:\na\nb\nc");
    assert.deepEqual(state.savedValues.items, ["a", "b", "c"]);
});

test("test_walk_answers_an_is_empty_check_with_yes_and_ends_complete", () => {
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildCheckDiagramText("run: bun lines.ts<br/>limit: 5<br/>saves: items", "items is empty"));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    const stop = executeWalkToStop(diagram, state, folder);
    assert.deepEqual([stop.kind, stop.endKind, stop.blockId, stop.instruction], [StopKind.Exit, EndKind.Complete, "B_EXIT_COMPLETE", "Yes"]);
});

test("test_walk_answers_an_is_empty_check_with_no_and_ends_stopped", () => {
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildCheckDiagramText("run: bun lines.ts a<br/>limit: 5<br/>saves: items", "items is empty"));
    const state = createWalkState("/d.mmd", diagram.enterId);
    const stop = executeWalkToStop(diagram, state, folder);
    assert.deepEqual([stop.kind, stop.endKind, stop.blockId], [StopKind.Exit, EndKind.Stopped, "B_EXIT_STOPPED"]);
});

test("test_walk_stops_at_an_ask_decision_with_the_choice_texts", () => {
    const diagram = parseDiagram(buildAskDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    const stop = executeWalkToStop(diagram, state, "/");
    assert.deepEqual([stop.kind, stop.blockId, stop.choices], [StopKind.Ask, "Q_ASK", ["Yes", "No"]]);
    assert.equal(stop.instruction, "Read /r. Is the fault in the code?");
});

test("test_next_step_goes_past_an_agent_block_to_the_exit", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    const stop = executeNextStep(diagram, state, "/", "B_WORK");
    assert.deepEqual([stop.kind, stop.endKind, stop.instruction], [StopKind.Exit, EndKind.Complete, "Done in /r"]);
});

test("test_next_step_follows_the_choice_that_the_agent_gave", () => {
    const diagram = parseDiagram(buildAskDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    const stop = executeNextStep(diagram, state, "/", "Q_ASK", "No");
    assert.deepEqual([stop.endKind, stop.blockId], [EndKind.Stopped, "B_EXIT_STOPPED"]);
});

test("test_next_step_throws_for_a_block_that_is_not_the_current_block", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeWrongBlock(): void {
        executeNextStep(diagram, state, "/", "B_START");
    }
    assert.throws(executeWrongBlock, /current block is B_WORK/);
    assert.equal(state.currentBlock, "B_WORK");
});

test("test_next_step_throws_for_a_block_name_that_the_diagram_does_not_have", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeUnknownBlock(): void {
        executeNextStep(diagram, state, "/", "B_GHOST");
    }
    assert.throws(executeUnknownBlock, /no block named B_GHOST/);
});

test("test_next_step_throws_with_the_allowed_choices_when_an_ask_gets_no_choice", () => {
    const diagram = parseDiagram(buildAskDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeNoChoice(): void {
        executeNextStep(diagram, state, "/", "Q_ASK");
    }
    assert.throws(executeNoChoice, /allowed choices: Yes, No/);
});

test("test_next_step_throws_with_the_allowed_choices_for_a_choice_that_the_diagram_does_not_have", () => {
    const diagram = parseDiagram(buildAskDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeUnknownChoice(): void {
        executeNextStep(diagram, state, "/", "Q_ASK", "Maybe");
    }
    assert.throws(executeUnknownChoice, /Maybe[\s\S]*allowed choices: Yes, No/);
});

test("test_next_step_throws_for_a_choice_at_an_agent_block", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeStrayChoice(): void {
        executeNextStep(diagram, state, "/", "B_WORK", "Yes");
    }
    assert.throws(executeStrayChoice, /takes no choice/);
});

test("test_next_step_throws_after_an_exit_block", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    executeNextStep(diagram, state, "/", "B_WORK");
    function executeAfterExit(): void {
        executeNextStep(diagram, state, "/", "B_EXIT_COMPLETE");
    }
    assert.throws(executeAfterExit, /already ended/);
});

test("test_walk_counts_the_visit_of_an_ask_decision", () => {
    const diagram = parseDiagram(buildAskDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    assert.deepEqual(state.visitCounts, { Q_ASK: 1 });
});

test("test_visits_to_3_goes_back_to_the_agent_twice_and_then_ends", () => {
    const diagram = parseDiagram(buildVisitLimitDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    const stopKinds = [executeWalkToStop(diagram, state, "/").kind];
    for (let visit = 1; visit <= 3; visit++)
        stopKinds.push(executeNextStep(diagram, state, "/", "B_WORK").kind);
    assert.deepEqual(stopKinds, [StopKind.Agent, StopKind.Agent, StopKind.Agent, StopKind.Exit]);
});

test("test_walk_forgets_the_saved_value_that_a_command_block_names", () => {
    const { folder } = createWalkFolder("");
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: "run: bun lines.ts a<br/>limit: 5<br/>saves: items<br/>forgets: old" },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Got {items}") },
    ];
    const diagram = parseDiagram(buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_WORK"]]));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.old = ["x"];
    executeWalkToStop(diagram, state, folder);
    assert.deepEqual(state.savedValues, { items: ["a"] });
});

test("test_walk_forgets_the_saved_value_that_an_agent_block_names_only_when_the_agent_finishes", () => {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: `${buildPromptNote("Work on {old}")}<br/>forgets: old` },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    const diagram = parseDiagram(buildDiagramText(blocks, [["B_START", "B_WORK"], ["B_WORK", "B_EXIT_COMPLETE"]]));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.old = ["x"];
    const stop = executeWalkToStop(diagram, state, "/");
    assert.deepEqual([stop.instruction, state.savedValues.old], ["Work on x", ["x"]]);
    executeNextStep(diagram, state, "/", "B_WORK");
    assert.equal(state.savedValues.old, undefined);
});

test("test_walk_forgets_the_earlier_lists_of_the_decisions_that_check_a_forgotten_name", () => {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_FORGET", className: "Command", label: "Forget", note: `${getNoopRunNote()}<br/>forgets: items` },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Work") },
        { id: "Q_SEEN", className: "Decision", label: "Seen?", note: "check: items was seen before" },
        { id: "Q_OTHER", className: "Decision", label: "Other?", note: "check: other was seen before" },
    ];
    const diagram = parseDiagram(buildDiagramText(blocks, [["B_START", "B_FORGET"], ["B_FORGET", "B_WORK"]]));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.items = ["a"];
    state.seenLists = { Q_SEEN: [["a"]], Q_OTHER: [["b"]] };
    executeWalkToStop(diagram, state, "/");
    assert.deepEqual(state.seenLists, { Q_OTHER: [["b"]] });
});

test("test_next_step_saves_the_values_that_the_agent_hands_back", () => {
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, folder);
    const stop = executeNextStep(diagram, state, folder, "B_FIX", undefined, { values: { fixedList: ["a", "b"] } });
    assert.deepEqual([stop.instruction, state.savedValues.fixedList], ["Done a\nb", ["a", "b"]]);
});

test("test_next_step_saves_one_text_value_as_a_list_of_one_line", () => {
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, folder);
    executeNextStep(diagram, state, folder, "B_FIX", undefined, { values: { fixedList: "one" } });
    assert.deepEqual(state.savedValues.fixedList, ["one"]);
});

test("test_next_step_throws_when_the_values_have_no_key_for_a_saves_name", () => {
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeEmptyValues(): void {
        executeNextStep(diagram, state, "/", "B_FIX", undefined, { values: {} });
    }
    assert.throws(executeEmptyValues, /needs a value for fixedList/);
    assert.equal(state.currentBlock, "B_FIX");
});

test("test_next_step_throws_when_the_values_have_a_key_that_is_not_a_saves_name", () => {
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeExtraValue(): void {
        executeNextStep(diagram, state, "/", "B_FIX", undefined, { values: { fixedList: "a", other: "b" } });
    }
    assert.throws(executeExtraValue, /other is not a saves: name of B_FIX/);
    assert.equal(state.currentBlock, "B_FIX");
});

test("test_next_step_throws_when_a_value_is_not_a_text_or_a_list_of_texts", () => {
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeNumberValue(): void {
        executeNextStep(diagram, state, "/", "B_FIX", undefined, { values: { fixedList: 3 } });
    }
    assert.throws(executeNumberValue, /value of fixedList must be a text or a list of texts/);
});

test("test_next_step_throws_when_an_agent_block_with_a_saves_line_gets_no_values", () => {
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeNoValues(): void {
        executeNextStep(diagram, state, "/", "B_FIX");
    }
    assert.throws(executeNoValues, /B_FIX needs values=<JSON> with: fixedList/);
});

test("test_next_step_throws_for_values_at_a_block_that_has_no_saves_line", () => {
    const diagram = parseDiagram(buildAgentDiagramText(buildPromptNote("Fix")));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeStrayValues(): void {
        executeNextStep(diagram, state, "/", "B_WORK", undefined, { values: { fixedList: "a" } });
    }
    assert.throws(executeStrayValues, /B_WORK takes no values/);
});

test("test_next_step_with_the_none_fit_choice_saves_the_reason_and_reaches_the_none_fit_exit", () => {
    const diagram = parseDiagram(buildNoFitDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    const stop = executeNextStep(diagram, state, "/", "Q_ASK", "None of these fit", { reason: "the case is odd" });
    assert.deepEqual([stop.blockId, stop.instruction, state.savedValues.noFitReason], ["B_EXIT_NO_FIT", "No choice fits: the case is odd", ["the case is odd"]]);
});

test("test_next_step_throws_for_the_none_fit_choice_with_no_reason", () => {
    const diagram = parseDiagram(buildNoFitDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeNoReason(): void {
        executeNextStep(diagram, state, "/", "Q_ASK", "None of these fit");
    }
    assert.throws(executeNoReason, /needs reason=<text>/);
    assert.equal(state.currentBlock, "Q_ASK");
});

test("test_next_step_throws_for_a_reason_with_a_choice_that_is_not_the_none_fit_choice", () => {
    const diagram = parseDiagram(buildNoFitDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    executeWalkToStop(diagram, state, "/");
    function executeStrayReason(): void {
        executeNextStep(diagram, state, "/", "Q_ASK", "Yes", { reason: "why" });
    }
    assert.throws(executeStrayReason, /takes a reason only with the choice None of these fit/);
});

test("test_walk_stops_at_the_none_fit_choice_with_the_none_fit_choice_text_in_the_stop", () => {
    const diagram = parseDiagram(buildNoFitDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    const stop = executeWalkToStop(diagram, state, "/");
    assert.deepEqual([stop.choices, stop.noFitChoice], [["Yes", "No", "None of these fit"], "None of these fit"]);
});

test("test_walk_stops_at_an_agent_block_with_the_saves_names_in_the_stop", () => {
    const diagram = parseDiagram(buildAgentSavesDiagramText());
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    assert.deepEqual(executeWalkToStop(diagram, state, "/").savesNames, ["fixedList"]);
});

test("test_walk_stops_at_a_call_block_with_the_call_kind", () => {
    const diagram = parseDiagram(createCallerText("passes: repoFolder", getLastCallCheck()));
    const state = createWalkState("/d.mmd", diagram.enterId);
    state.savedValues.repoFolder = ["/r"];
    const stop = executeWalkToStop(diagram, state, "/");
    assert.deepEqual([stop.kind, stop.blockId, state.currentBlock], [StopKind.Call, "B_CALL", "B_CALL"]);
});

test("test_was_seen_before_ends_the_loop_when_the_list_comes_back_in_another_order", () => {
    const { folder } = createWalkFolder("");
    const listPath = join(folder, "list.txt");
    writeFileSync(listPath, "a\nb\n");
    const diagram = parseDiagram(buildSeenListDiagramText(listPath));
    const state = createWalkState("/d.mmd", diagram.enterId);
    const firstStop = executeWalkToStop(diagram, state, folder);
    writeFileSync(listPath, "b\na\n");
    const secondStop = executeNextStep(diagram, state, folder, "B_WORK");
    assert.deepEqual([firstStop.kind, secondStop.kind, secondStop.instruction], [StopKind.Agent, StopKind.Exit, "Stuck b\na"]);
});
