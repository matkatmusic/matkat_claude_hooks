// Stop reflow hook: blocks on over-cap comments in the files edited this session.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createFileWith, executeStop, getLongComment } from "./commentLengthLimiterTestHelpers.ts";

test("an edited file with a long comment blocks the stop", () => {
    const out = JSON.parse(executeStop([createFileWith(getLongComment())], {}));
    assert.equal(out.decision, "block");
});

test("stop_hook_active passes", () => {
    assert.equal(executeStop([createFileWith(getLongComment())], { stop_hook_active: true }), "");
});

test("no edited files passes", () => {
    assert.equal(executeStop([], {}), "");
});
