import { test, type TestContext } from "node:test";
import { assertStartOpensOneReadyChat, assertNextJobGoesToReadyChat, assertNoSecondReadyChat, assertReadyChatHoldsNoPlace, assertIdleAtLimitWithReadyChat, assertStartNamesStuckChatsWithReadyChat, assertCloseHelperPanesClosesReadyChat, assertReadyChatThatFailsToOpen, assertNoSecondReadyChatBesideUnfreeOne } from "./helperPoolReadyChatTestHelpers.ts";
import { addBusyHelper, addTypingHelper } from "./helperPoolTestHelpers.ts";

test("test_start_opens_no_second_ready_chat_beside_a_busy_ready_chat", { timeout: 90000 }, (t: TestContext) => {
    assertNoSecondReadyChatBesideUnfreeOne(t, addBusyHelper);
});
test("test_start_opens_no_second_ready_chat_beside_a_ready_chat_with_typed_text", { timeout: 90000 }, (t: TestContext) => {
    assertNoSecondReadyChatBesideUnfreeOne(t, addTypingHelper);
});

test("test_start_opens_one_ready_chat_after_it_sends_the_job", { timeout: 90000 }, (t: TestContext) => {
    assertStartOpensOneReadyChat(t);
});
test("test_start_gives_the_next_job_to_the_ready_chat", { timeout: 90000 }, (t: TestContext) => {
    assertNextJobGoesToReadyChat(t);
});
test("test_start_opens_no_second_ready_chat", { timeout: 90000 }, (t: TestContext) => {
    assertNoSecondReadyChat(t);
});
test("test_the_ready_chat_holds_no_helper_place", { timeout: 90000 }, (t: TestContext) => {
    assertReadyChatHoldsNoPlace(t);
});
test("test_idle_prints_none_at_the_limit_while_a_ready_chat_is_open", { timeout: 90000 }, (t: TestContext) => {
    assertIdleAtLimitWithReadyChat(t);
});
test("test_start_names_the_stuck_chats_while_a_ready_chat_is_open", { timeout: 90000 }, (t: TestContext) => {
    assertStartNamesStuckChatsWithReadyChat(t);
});
test("test_closeHelperPanes_closes_the_ready_chat", { timeout: 90000 }, (t: TestContext) => {
    assertCloseHelperPanesClosesReadyChat(t);
});
test("test_start_fails_after_the_send_when_the_ready_chat_does_not_open", { timeout: 90000 }, (t: TestContext) => {
    assertReadyChatThatFailsToOpen(t);
});
