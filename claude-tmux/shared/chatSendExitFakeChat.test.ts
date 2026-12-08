import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Script } from "node:vm";
import { getFakeExitChatProgram } from "./chatSendExitFakeChat.ts";

function test_getFakeExitChatProgram_gives_code_that_compiles(): void {
    // Scenario: join the code parts, then compile the program without a run. A syntax error throws.
    assert.doesNotThrow(() => new Script(getFakeExitChatProgram()));
}

test("test_getFakeExitChatProgram_gives_code_that_compiles", test_getFakeExitChatProgram_gives_code_that_compiles);
