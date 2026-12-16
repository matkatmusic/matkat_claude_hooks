import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listBoxLaunchers } from "./launchSketchBox.ts";
import { SketchBlock } from "./sketchBlock.ts";

test("test_the_exit_box_and_the_stop_box_have_no_launcher", () => {
    const launchers = listBoxLaunchers();
    assert.equal(launchers[SketchBlock.B_EXIT_DEBT_FIXING_LOOP], undefined);
    // assert.equal(launchers[SketchBlock.B_STOP_NO_DEBT_REMOVED], undefined);
    assert.equal(launchers[SketchBlock.B_STOP_DEBT_IS_STUCK], undefined);
});
