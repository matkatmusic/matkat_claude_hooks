// A lap scan that runs two times gives the first answer. An agent can die before it writes.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";
import { readRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { executeSketchLap } from "./startSketchLapTestHelpers.ts";

test("test_a_second_scan_of_the_same_lap_gives_the_same_answer", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getSourceText() });
    // the state is saved and no answer file exists, as after a dead agent
    const first = await executeSketchLap(repo, [], 1);
    const second = await executeSketchLap(repo, [], 1);
    assert.deepEqual(second, first);
    // assert.notEqual(second.block, SketchBlock.B_STOP_NO_DEBT_REMOVED);
    assert.notEqual(second.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.equal(readRunState(repo).debtKeys.length, 1);
});
