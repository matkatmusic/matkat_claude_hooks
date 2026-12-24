import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findSessionIdOfPane } from "../../claude-tmux/shared/chatPane.ts";
import { createTemporaryFolder } from "../../claude-tmux/shared/chatTestHelpers.ts";
import { executeCloseOfChatThatEndsBeforeTheTake, executeCloseOfChatWithMod,writeSessionRecord } from "./closeHelperChatTestHelpers.ts";

test("test_findSessionIdOfPane_needs_both_the_chat_name_and_the_pane", () => {
    const folder = createTemporaryFolder();
    writeSessionRecord(folder, "1.json", { name: "team helper 1", tmux: "s:@1.%11", sessionId: "other-pane" });
    writeSessionRecord(folder, "2.json", { name: "team helper 2", tmux: "s:@1.%1", sessionId: "other-name" });
    writeSessionRecord(folder, "3.json", { name: "team helper 1", tmux: "s:@1.%1", sessionId: "wanted" });
    assert.equal(findSessionIdOfPane(folder, "%1", "team helper 1"), "wanted");
});

test("test_findSessionIdOfPane_gives_nothing_with_no_sessions_folder", () => {
    assert.equal(findSessionIdOfPane(`${createTemporaryFolder()}/missing`, "%1", "team helper 1"), undefined);
});

test("test_a_chat_that_ends_before_the_take_is_no_error", { timeout: 120000 }, (t) => {
    const run = executeCloseOfChatThatEndsBeforeTheTake(t);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, "");
});

test("test_a_chat_with_a_mod_gets_exit_through_its_inbox_and_closes", { timeout: 120000 }, (t) => {
    const close = executeCloseOfChatWithMod(t, true);
    assert.equal(close.run.status, 0, close.run.stderr);
    assert.equal(close.takenText, "/exit");
    assert.equal(close.isPaneOpen, false);
});

test("test_a_mod_that_does_not_take_exit_leaves_the_pane_open_with_no_place", { timeout: 120000 }, (t) => {
    const close = executeCloseOfChatWithMod(t, false);
    assert.equal(close.run.status, 0, close.run.stderr);
    assert.match(close.run.stdout, /the mod of "close test helper 1" did not take \/exit/);
    assert.equal(close.exitState, "sent");
    assert.equal(close.isPaneOpen, true);
});
