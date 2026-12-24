import { test } from "node:test";
import type { TestContext } from "node:test";
import { assertLimitIsSavedWithoutPanes, assertNewChatStartsWhenNoChatIsFree, assertNoChatOpensAboveLimit, assertReleasedJobChatGetsExitAndCloses, assertOpenJobChatGetsNoExit, assertStuckChatsHoldNoPlaceAndGetNoJob, assertStuckChatIsLoggedAndStaysOpen, assertClosedChatIsNotReported, assertUnreachedChatHoldsItsPlace, assertWaitEndsWhenAllPlacesAreStuckAndNoJobWaits, assertWaitFailsWhenAllPlacesAreStuckAndJobWaits, assertPoolWalkCanEndWhenAllPlacesAreStuck, assertStartNamesChatsWhenAllPlacesAreStuck, assertReleaseRecordsReleasingChat, assertBusyChatWithModGetsExitOneTime, assertOldCloseStateHoldsNoPlace, assertNewCloseStateKeepsItsPlace } from "./helperPoolFreshChatTestHelpers.ts";

test("test_a_chat_in_sending_for_over_300_s_holds_no_place", { timeout: 90000 }, (t: TestContext) => {
    assertOldCloseStateHoldsNoPlace(t, "sending");
});
test("test_a_chat_in_sendFailed_for_over_300_s_holds_no_place", { timeout: 90000 }, (t: TestContext) => {
    assertOldCloseStateHoldsNoPlace(t, "sendFailed");
});
test("test_a_chat_in_sending_for_less_than_300_s_keeps_its_state", { timeout: 90000 }, (t: TestContext) => {
    assertNewCloseStateKeepsItsPlace(t);
});

test("test_a_done_busy_chat_with_a_mod_gets_exit_one_time", { timeout: 90000 }, (t: TestContext) => {
    assertBusyChatWithModGetsExitOneTime(t);
});

test("test_assert_saves_the_helper_limit_without_panes", { timeout: 90000 }, (t: TestContext) => {
    assertLimitIsSavedWithoutPanes(t);
});
test("test_start_opens_a_new_helper_chat_when_no_chat_is_free", { timeout: 90000 }, (t: TestContext) => {
    assertNewChatStartsWhenNoChatIsFree(t);
});
test("test_idle_prints_none_when_the_helper_limit_is_reached", { timeout: 90000 }, (t: TestContext) => {
    assertNoChatOpensAboveLimit(t);
});
test("test_a_chat_whose_job_is_released_gets_exit_and_closes", { timeout: 90000 }, (t: TestContext) => {
    assertReleasedJobChatGetsExitAndCloses(t);
});
test("test_a_chat_whose_job_is_open_gets_no_exit", { timeout: 90000 }, (t: TestContext) => {
    assertOpenJobChatGetsNoExit(t);
});
test("test_chats_that_got_exit_and_did_not_close_hold_no_place_and_get_no_job", { timeout: 90000 }, (t: TestContext) => {
    assertStuckChatsHoldNoPlaceAndGetNoJob(t);
});
test("test_closeHelperChat_logs_a_chat_that_did_not_close_and_leaves_its_pane", { timeout: 90000 }, (t: TestContext) => {
    assertStuckChatIsLoggedAndStaysOpen(t);
});
test("test_closeHelperChat_reports_nothing_for_a_chat_that_closed", { timeout: 90000 }, (t: TestContext) => {
    assertClosedChatIsNotReported(t);
});
test("test_a_chat_that_exit_did_not_reach_holds_its_place", { timeout: 90000 }, (t: TestContext) => {
    assertUnreachedChatHoldsItsPlace(t);
});
test("test_wait_ends_when_all_places_are_stuck_and_no_job_waits", { timeout: 90000 }, (t: TestContext) => {
    assertWaitEndsWhenAllPlacesAreStuckAndNoJobWaits(t);
});
test("test_wait_fails_at_once_when_all_places_are_stuck_and_a_job_waits", { timeout: 90000 }, (t: TestContext) => {
    assertWaitFailsWhenAllPlacesAreStuckAndJobWaits(t);
});
test("test_the_pool_walk_can_end_when_all_places_are_stuck", { timeout: 90000 }, (t: TestContext) => {
    assertPoolWalkCanEndWhenAllPlacesAreStuck(t);
});
test("test_start_names_the_chats_when_all_places_are_stuck", { timeout: 90000 }, (t: TestContext) => {
    assertStartNamesChatsWhenAllPlacesAreStuck(t);
});
test("test_releaseWork_records_the_chat_that_released_the_job", { timeout: 90000 }, (t: TestContext) => {
    assertReleaseRecordsReleasingChat(t);
});
