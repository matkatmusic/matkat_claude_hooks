import assert from "node:assert/strict";
import { test } from "node:test";
import { isScreenIdle } from "./strangerSession.ts";

function testIsScreenIdleIsTrueOnlyWithPromptNoBusyLineAndNoDialog() {
    assert.equal(isScreenIdle("❯ "), true);
    assert.equal(isScreenIdle("❯ \nesc to interrupt"), false);
    assert.equal(isScreenIdle("❯ \nEsc to cancel"), false);
    assert.equal(isScreenIdle("no prompt here"), false);
}

test("isScreenIdle is true only with a prompt, no busy line and no dialog", testIsScreenIdleIsTrueOnlyWithPromptNoBusyLineAndNoDialog);

// weak test (2): checks only the argument count, so it passes with an empty function body
