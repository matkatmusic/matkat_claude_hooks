// Open places are debt of the lap: they reach the other debt box, and two equal laps stop the run.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { SketchBlock } from "./sketchBlock.ts";
import { executeSketchLap } from "./startSketchLapTestHelpers.ts";
import { createRepo } from "./renameDebtTestHelper.ts";

test("test_only_open_places_give_the_other_debt_box", { timeout: 120000 }, async () => {
    // a repo with no debt, and one open place
    const repo = createRepo({ "a.txt": "x\n" });
    const answer = await executeSketchLap(repo, ["a.txt:1: x"]);
    // the run does not end, and the box holds the place
    assert.equal(answer.block, SketchBlock.B_FIX_OTHER_DEBT);
    assert.deepEqual(answer.openPlaces, ["a.txt:1: x"]);
});

// Turned off: a stuck place now gets one retry first. See stuckLap.test.ts.
// test("test_the_same_open_places_two_times_stop_the_run", { timeout: 120000 }, async () => {
//     const repo = createRepo({ "a.txt": "x\n" });
//     await executeSketchLap(repo, ["a.txt:1: x"]);
//     // const second = await executeSketchLap(repo, ["a.txt:1: x"]);
//     const second = await executeSketchLap(repo, ["a.txt:1: x"], 2);
//     assert.equal(second.block, SketchBlock.B_STOP_NO_DEBT_REMOVED);
// });
