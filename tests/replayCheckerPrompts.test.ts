import assert from "node:assert/strict";
import { test } from "node:test";
import { loadPrompt, getOldPromptCommit, getNewPromptCommit } from "../ask-dont-dump/mod/tests/replayCheckerPrompts.ts";

// function assertBothPromptCommitsHaveArgumentsPlaceholder(): void {
//     const oldPrompt = loadPrompt(getOldPromptCommit());
//     const newPrompt = loadPrompt(getNewPromptCommit());
//     assert.ok(oldPrompt.includes("$ARGUMENTS"));
//     assert.ok(newPrompt.includes("$ARGUMENTS"));
// }
// test("both prompt commits resolve to text with the $ARGUMENTS placeholder", assertBothPromptCommitsHaveArgumentsPlaceholder);
