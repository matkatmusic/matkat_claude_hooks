import assert from "node:assert/strict";
import { test } from "node:test";
// import { isScreenIdle, launchSession } from "./strangerSession.ts";
import { isScreenIdle } from "./strangerSession.ts";

test("isScreenIdle is true only with a prompt, no busy line and no dialog", () => {
  assert.equal(isScreenIdle("❯ "), true);
  assert.equal(isScreenIdle("❯ \nesc to interrupt"), false);
  assert.equal(isScreenIdle("❯ \nEsc to cancel"), false);
  assert.equal(isScreenIdle("no prompt here"), false);
});

// weak test (2): checks only the argument count, so it passes with an empty function body
// test("launchSession takes a model, a bed and a config folder first", () => {
//   assert.equal(launchSession.length, 3);
// });
