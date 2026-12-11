import assert from "node:assert/strict";
import { test } from "node:test";
import { getTurnsPattern } from "./strangerConstants.ts";

// weak test (2): asserts only constant values

test("getTurnsPattern reads the turn count from a status line", () => {
    assert.equal(getTurnsPattern().exec("3 turns")![1], "3");
});
