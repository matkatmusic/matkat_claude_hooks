import { test } from "node:test";
import { strict as assert } from "node:assert";
import { launchBoxlessChat, readSwapLog } from "./chatSendLogTestHelpers.ts";
import { sendToFakeChat } from "./chatSendTestHelpers.ts";

test("test_a_failed_send_writes_the_pane_screen_and_size_to_the_swap_log", { timeout: 90000 }, (context) => {
    const pane = launchBoxlessChat(context);
    const logLengthBefore = readSwapLog().length;
    const result = sendToFakeChat(pane, "hello");
    // The error text that callers match on stays.
    assert.match(result.stderr, /the text did not appear in the input box/);
    const addedLog = readSwapLog().slice(logLengthBefore);
    assert.ok(addedLog.includes("screen-with-no-box"), addedLog);
    assert.ok(addedLog.includes("37x17"), addedLog);
});
