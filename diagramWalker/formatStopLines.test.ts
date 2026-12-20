import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatStopLines } from "./formatStopLines.ts";
import { EndKind, StopKind } from "./walkSteps.ts";

test("test_agent_stop_prints_the_block_the_instruction_and_the_next_command", () => {
    const stop = { kind: StopKind.Agent, blockId: "B_WORK", instruction: "Fix a\nFix b", choices: [] };
    const lines = formatStopLines(stop, "myWalk", "/walk/walkDiagram.ts", "/r");
    assert.deepEqual(lines, ["block: B_WORK", "instruction:", "Fix a", "Fix b", "next command: bun --cwd=/r /walk/walkDiagram.ts next myWalk B_WORK"]);
});

test("test_ask_stop_prints_each_choice_with_its_own_next_command", () => {
    const stop = { kind: StopKind.Ask, blockId: "Q_ASK", instruction: "Is it?", choices: ["Yes", "None of these"] };
    const lines = formatStopLines(stop, "myWalk", "/w.ts", "/r");
    assert.deepEqual(lines.slice(4), ["next command for Yes: bun --cwd=/r /w.ts next myWalk Q_ASK Yes", "next command for None of these: bun --cwd=/r /w.ts next myWalk Q_ASK 'None of these'"]);
    assert.equal(lines[3], "choices: Yes, None of these");
});

test("test_ask_stop_prints_the_reason_argument_for_the_none_fit_choice_only", () => {
    const stop = { kind: StopKind.Ask, blockId: "Q_ASK", instruction: "Is it?", choices: ["Yes", "None of these fit"], noFitChoice: "None of these fit" };
    const lines = formatStopLines(stop, "myWalk", "/w.ts", "/r");
    assert.deepEqual(lines.slice(4), ["next command for Yes: bun --cwd=/r /w.ts next myWalk Q_ASK Yes", "next command for None of these fit: bun --cwd=/r /w.ts next myWalk Q_ASK 'None of these fit' 'reason=<reason>'"]);
});

test("test_agent_stop_with_saves_names_prints_the_values_argument", () => {
    const stop = { kind: StopKind.Agent, blockId: "B_FIX", instruction: "Fix", choices: [], savesNames: ["fixedList", "otherList"] };
    const lines = formatStopLines(stop, "myWalk", "/w.ts", "/r");
    assert.equal(lines.at(-1), `next command: bun --cwd=/r /w.ts next myWalk B_FIX 'values={"fixedList":"<text>","otherList":"<text>"}'`);
});

test("test_exit_stop_prints_the_end_kind_the_block_and_the_result_and_no_command", () => {
    const stop = { kind: StopKind.Exit, blockId: "B_EXIT_COMPLETE", instruction: "All done", choices: [], endKind: EndKind.Complete };
    assert.deepEqual(formatStopLines(stop, "myWalk", "/w.ts", "/r"), ["end: complete", "block: B_EXIT_COMPLETE", "result: All done"]);
});

test("test_next_command_quotes_a_name_with_a_space", () => {
    const stop = { kind: StopKind.Agent, blockId: "B_WORK", instruction: "x", choices: [] };
    const lines = formatStopLines(stop, "my walk", "/w.ts", "/r");
    assert.equal(lines.at(-1), "next command: bun --cwd=/r /w.ts next 'my walk' B_WORK");
});

test("test_next_command_quotes_a_project_folder_with_a_space", () => {
    const stop = { kind: StopKind.Agent, blockId: "B_WORK", instruction: "x", choices: [] };
    const lines = formatStopLines(stop, "myWalk", "/w.ts", "/my repo");
    assert.equal(lines.at(-1), "next command: bun '--cwd=/my repo' /w.ts next myWalk B_WORK");
});
