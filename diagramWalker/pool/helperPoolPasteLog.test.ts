import { test, type TestContext } from "node:test";
import { assertPasteGoesToTheProjectRootLog, assertResendIsLogged, assertStartPasteIsLogged } from "./helperPoolPasteLogTestHelpers.ts";

test("test_a_paste_from_a_folder_inside_the_project_goes_to_the_project_log", () => {
    assertPasteGoesToTheProjectRootLog();
});

test("test_the_pasted_start_text_is_logged_whole_with_walk_and_chat_name", { timeout: 30000 }, (t: TestContext) => {
    assertStartPasteIsLogged(t);
});

test("test_a_resent_start_text_is_logged_as_a_resend", { timeout: 30000 }, (t: TestContext) => {
    assertResendIsLogged(t);
});
