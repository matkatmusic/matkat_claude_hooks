// A place that a rename cannot repair stays open and is in the report of the loop.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeFileRenameLap, executeFunctionRenameLap } from "./clearDebtLoopPlaces.workflowTestHelpers.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { listLoopSteps } from "./skillBodyLoopSteps.ts";
import { createSketchLap, executeFixLap } from "./sketchLoop.workflowTestHelpers.ts";

test("test_a_place_the_repair_agent_returns_is_in_the_report", async () => {
    const run = await executeFileRenameLap({ unrepairedNumbers: [2], foundPlaces: [] });
    assert.deepEqual(run.report.unrepairedPlaces, ["a.txt:2: two"]);
});

test("test_a_dead_repair_agent_keeps_all_places", async () => {
    const run = await executeFileRenameLap(null);
    assert.deepEqual(run.report.unrepairedPlaces, ["a.txt:1: one", "a.txt:2: two"]);
});

test("test_a_place_the_repair_agent_finds_is_in_the_report", async () => {
    const run = await executeFileRenameLap({ unrepairedNumbers: [], foundPlaces: ["b.py:3: __import__(name)"] }, { oldPythonStems: ["foo_bar"] });
    assert.deepEqual(run.report.unrepairedPlaces, ["b.py:3: __import__(name)"]);
    // the agent gets the old module name
    assert.ok(run.promptsByLabel["rename-leftovers"].includes("foo_bar"));
});

test("test_the_other_debt_box_adds_no_new_place", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { openPlaces: ["a.txt:1: one"] });
    const run = await executeFixLap(lap, { "rename-leftovers": [{ unrepairedNumbers: [1, 1], foundPlaces: ["c.py:9: new words"] }] });
    assert.deepEqual(run.report.unrepairedPlaces, ["a.txt:1: one"]);
});

test("test_two_wordings_of_one_place_give_one_entry", async () => {
    const run = await executeFunctionRenameLap(["leftover: b.py:1: getattr(a)", "b.py:1: the getattr call"]);
    assert.deepEqual(run.report.unrepairedPlaces, ["b.py:1: getattr(a)"]);
});

test("test_a_long_place_is_cut", async () => {
    const run = await executeFunctionRenameLap([`leftover: b.py:1: ${"x".repeat(500)}`]);
    assert.equal(run.report.unrepairedPlaces[0].length, 200);
});

test("test_a_quote_in_a_place_does_not_break_the_lap_command", async () => {
    const run = await executeFunctionRenameLap(["leftover: b.py:1: getattr(a, 'thing')"]);
    assert.ok(run.promptsByLabel["program:startSketchLap"].includes("getattr(a, '\\''thing'\\'')"));
});

test("test_a_number_with_no_place_stops_the_run", async () => {
    await assert.rejects(executeFileRenameLap({ unrepairedNumbers: [3], foundPlaces: [] }), /no place: 3/);
});

test("test_a_left_line_of_the_rename_helper_is_in_the_report", async () => {
    const run = await executeFunctionRenameLap(["leftover: b.py:1: getattr(a, 'thing')"]);
    assert.deepEqual(run.report.unrepairedPlaces, ["b.py:1: getattr(a, 'thing')"]);
});

test("test_a_place_is_listed_one_time", async () => {
    const run = await executeFunctionRenameLap(["leftover: b.py:1: x", "b.py:1: x"]);
    assert.deepEqual(run.report.unrepairedPlaces, ["b.py:1: x"]);
});

test("test_the_next_lap_gets_the_open_places", async () => {
    const run = await executeFunctionRenameLap(["leftover: b.py:1: x"]);
    assert.ok(run.promptsByLabel["program:startSketchLap"].includes("b.py:1: x"));
});

test("test_the_other_debt_box_sends_the_places_to_the_repair_agent", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { openPlaces: ["a.txt:1: one", "a.txt:2: two"] });
    const run = await executeFixLap(lap, { "rename-leftovers": [{ unrepairedNumbers: [1], foundPlaces: [] }] });
    assert.deepEqual(run.report.unrepairedPlaces, ["a.txt:1: one"]);
});

test("test_the_skill_body_shows_unrepairedPlaces", () => {
    const stepText = listLoopSteps("/loop.js").join("\n");
    assert.ok(stepText.includes("unrepairedPlaces"));
});
