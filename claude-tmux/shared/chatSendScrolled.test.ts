import { test, type TestContext } from "node:test";
import { assertHandoffCommandIsSubmitted } from "./chatSendScrolledTestHelpers.ts";

test("test_sendTextToChat_submits_the_handoff_command_in_a_small_pane", { timeout: 90000 }, (t: TestContext) => {
    assertHandoffCommandIsSubmitted(t);
});
