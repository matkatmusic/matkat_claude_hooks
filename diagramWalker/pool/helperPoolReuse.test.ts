import { test, type TestContext } from "node:test";
import { assertSmallChatGetsNoExit, assertUsedChatGetsJobFirst, assertUsedChatHoldsNoPlace, assertStartRemovesValue, assertLateValueGivesNoJobAfterExit, assertStartStoresWalkOnPane } from "./helperPoolReuseTestHelpers.ts";
import { assertReleasedChatGetsNoClose, assertReleasedChatGetsNextJob, assertReleasedChatHoldsNoPlace, assertBusyDoesNotWaitForValue, assertWaitEndsWithoutValue, assertUsedChatWithNoValueGetsJobFirst, assertChatOfEmptiedJobsGetsNextJob } from "./helperPoolReuseTestHelpers.ts";

test("test_a_released_chat_at_15_percent_gets_no_close", { timeout: 90000 }, (t: TestContext) => {
    assertReleasedChatGetsNoClose(t);
});
test("test_a_released_chat_with_no_value_gets_the_next_job", { timeout: 90000 }, (t: TestContext) => {
    assertReleasedChatGetsNextJob(t);
});
test("test_a_released_chat_at_15_percent_gets_the_next_job", { timeout: 90000 }, (t: TestContext) => {
    assertReleasedChatGetsNextJob(t, 15);
});
test("test_a_released_chat_with_no_value_holds_no_place", { timeout: 90000 }, (t: TestContext) => {
    assertReleasedChatHoldsNoPlace(t);
});
test("test_a_released_chat_at_15_percent_holds_no_place", { timeout: 90000 }, (t: TestContext) => {
    assertReleasedChatHoldsNoPlace(t, 15);
});
test("test_busy_is_none_while_a_released_chat_has_no_value", { timeout: 90000 }, (t: TestContext) => {
    assertBusyDoesNotWaitForValue(t);
});
test("test_wait_returns_while_a_released_chat_has_no_value", { timeout: 90000 }, (t: TestContext) => {
    assertWaitEndsWithoutValue(t);
});
test("test_start_gives_the_job_to_a_used_chat_with_no_value_before_the_ready_chat", { timeout: 90000 }, (t: TestContext) => {
    assertUsedChatWithNoValueGetsJobFirst(t);
});
test("test_a_chat_of_an_emptied_jobs_file_gets_the_next_job", { timeout: 90000 }, (t: TestContext) => {
    assertChatOfEmptiedJobsGetsNextJob(t);
});

test("test_a_released_chat_under_15_percent_gets_no_exit", { timeout: 90000 }, (t: TestContext) => {
    assertSmallChatGetsNoExit(t);
});
// The pool sends no /exit now and waits for no context value, by user ruling.
// test("test_a_released_chat_at_15_percent_gets_exit", { timeout: 90000 }, (t: TestContext) => {
//     assertLargeChatGetsExit(t);
// });
// test("test_a_released_chat_with_no_value_gets_no_job_and_no_exit", { timeout: 90000 }, (t: TestContext) => {
//     assertChatWithNoValueGetsNoJobAndNoExit(t);
// });
// test("test_busy_is_not_none_while_a_released_chat_has_no_value", { timeout: 90000 }, (t: TestContext) => {
//     assertBusyWaitsForValue(t);
// });
// test("test_a_chat_with_no_value_gets_exit_when_the_value_comes", { timeout: 90000 }, (t: TestContext) => {
//     assertValueThatComesLaterGivesExit(t);
// });
// test("test_wait_does_not_return_while_a_released_chat_has_no_value", { timeout: 90000 }, (t: TestContext) => {
//     assertWaitDoesNotEndWithoutValue(t);
// });
// test("test_a_released_chat_with_no_value_gets_exit_after_the_wait_limit", { timeout: 90000 }, (t: TestContext) => {
//     assertNoValueGivesExitAfterWaitLimit(t);
// });
// test("test_a_released_chat_with_no_value_gets_no_exit_before_the_wait_limit", { timeout: 90000 }, (t: TestContext) => {
//     assertNoValueGivesNoExitBeforeWaitLimit(t);
// });
// test("test_a_chat_of_an_emptied_jobs_file_gets_no_job_and_exit_after_the_wait_limit", { timeout: 90000 }, (t: TestContext) => {
//     assertChatOfEmptiedJobsGetsNoJobThenExit(t);
// });
test("test_a_value_that_comes_after_exit_gives_the_chat_no_job", { timeout: 90000 }, (t: TestContext) => {
    assertLateValueGivesNoJobAfterExit(t);
});
// test("test_wait_ends_when_the_last_chat_with_no_value_is_done", { timeout: 90000 }, (t: TestContext) => {
//     assertWaitEndsWhenLastChatWithNoValueIsDone(t);
// });
test("test_start_stores_the_walk_on_the_pane_and_removes_the_release_time", { timeout: 90000 }, (t: TestContext) => {
    assertStartStoresWalkOnPane(t);
});
test("test_start_gives_the_job_to_the_used_chat_before_the_ready_chat", { timeout: 90000 }, (t: TestContext) => {
    assertUsedChatGetsJobFirst(t);
});
test("test_a_used_free_chat_holds_no_helper_place", { timeout: 90000 }, (t: TestContext) => {
    assertUsedChatHoldsNoPlace(t);
});
test("test_start_removes_the_context_value_before_the_paste", { timeout: 90000 }, (t: TestContext) => {
    assertStartRemovesValue(t);
});
// test("test_the_close_command_names_the_newest_walk_of_the_chat", { timeout: 90000 }, (t: TestContext) => {
//     assertCloseNamesNewestWalk(t);
// });
