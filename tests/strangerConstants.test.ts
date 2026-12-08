import assert from "node:assert/strict";
import { test } from "node:test";
import { TURNS_RE } from "./strangerConstants.ts";

// weak test (2): asserts only constant values

test("TURNS_RE reads the turn count from a status line", () => {
  assert.equal(TURNS_RE.exec("3 turns")![1], "3");
});
