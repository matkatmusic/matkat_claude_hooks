import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { launchFakeChat } from "./chatSendTestHelpers.ts";

function test_launchFakeChat_gives_the_pane_of_a_new_fake_chat(t: TestContext): void {
    // Scenario: a test needs a fake chat.  Step 1: start one.  Step 2: check that the answer names a tmux pane.
    const fakeChat = launchFakeChat(t, "250");
    assert.match(fakeChat.pane, /^%\d+$/);
}

test("test_launchFakeChat_gives_the_pane_of_a_new_fake_chat", test_launchFakeChat_gives_the_pane_of_a_new_fake_chat);
