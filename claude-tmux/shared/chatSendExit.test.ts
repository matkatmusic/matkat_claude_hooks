import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { launchFakeExitChat, sendExitToFakeChat, sendExitToFakeChatWithProcessId, setOwnTmuxServer } from "./chatSendExitTestHelpers.ts";
import { launchPane } from "./chatTestHelpers.ts";

test("test_sendExitToChat_closes_the_last_chat_of_its_server", (t) => {
    // Scenario: the chat is the only session.  Step 1: start it on an own server.
    setOwnTmuxServer(t);
    const { pane, resultFile } = launchFakeExitChat(t, "0");
    // Step 2: close it. The server ends with it, and that is not an error.
    const send = sendExitToFakeChat(pane, 5, 20);
    assert.equal(send.status, 0, send.stderr);
    assert.equal(readFileSync(resultFile, "utf8"), "exited-clean");
});

test("test_sendExitToChat_closes_the_last_chat_of_its_server_by_process_id", (t) => {
    // Scenario: the caller gives the process id of the chat.  Step 1: use an own server.
    setOwnTmuxServer(t);
    const { pane, resultFile } = launchFakeExitChat(t, "0");
    // Step 2: close it. It must succeed.
    const send = sendExitToFakeChatWithProcessId(pane);
    assert.equal(send.status, 0, send.stderr);
    assert.equal(readFileSync(resultFile, "utf8"), "exited-clean");
});

test("test_sendExitToChat_closes_a_chat_and_keeps_other_sessions", (t) => {
    // Scenario: one more session stays.  Step 1: start the chat and one more session on an own server.
    const socketPath = setOwnTmuxServer(t);
    const { pane } = launchFakeExitChat(t, "0");
    const other = launchPane(t, "other", ["sleep", "60"]);
    // Step 2: close the chat. It must succeed.
    const send = sendExitToFakeChat(pane, 5, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: only the other pane is left.
    const panes = spawnSync("tmux", ["-S", socketPath, "list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8" });
    assert.equal(panes.stdout.trim(), other.pane);
});

test("test_sendExitToChat_returns_when_the_server_ended_before_the_send", (t) => {
    // Scenario: the server is gone before the call.  Step 1: start a server, then end it.
    const socketPath = setOwnTmuxServer(t);
    const { pane } = launchPane(t, "gone", ["sleep", "60"]);
    assert.equal(spawnSync("tmux", ["-S", socketPath, "kill-server"]).status, 0);
    // Step 2: the chat is closed, so the call succeeds.
    const send = sendExitToFakeChat(pane, 2, 4);
    assert.equal(send.status, 0, send.stderr);
});

test("test_sendExitToChat_throws_on_a_bad_socket_path", (t) => {
    // Scenario: tmux fails for another reason.  Step 1: point tmux at a socket that cannot exist.
    setOwnTmuxServer(t);
    process.env.TMUX = "/no-such-folder/socket,0,0";
    // Step 2: the call must fail with the tmux error.
    const send = sendExitToFakeChat("%0", 2, 4);
    assert.notEqual(send.status, 0);
    assert.match(send.stderr, /error connecting to \/no-such-folder\/socket/);
});

test("test_sendExitToChat_closes_a_chat_with_no_background_work", (t) => {
    // Scenario: a chat with no helper closes.  Step 1: start a fake chat with no helper.
    const { pane, resultFile } = launchFakeExitChat(t, "0");
    // Step 2: close it with helper wait 5 seconds and close wait 20 seconds. It must succeed.
    const send = sendExitToFakeChat(pane, 5, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the fake chat exited with no stop dialog.
    assert.equal(readFileSync(resultFile, "utf8"), "exited-clean");
});

test("test_sendExitToChat_waits_for_background_work_to_finish", (t) => {
    // Scenario: the function waits for a helper that ends after 5 seconds.  Step 1: start that fake chat.
    const { pane, resultFile } = launchFakeExitChat(t, "5000");
    // Step 2: close it with helper wait 60 seconds and close wait 20 seconds. It must succeed.
    const send = sendExitToFakeChat(pane, 60, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the fake chat exited clean, so nobody chose "Exit and stop tasks".
    assert.equal(readFileSync(resultFile, "utf8"), "exited-clean");
});

test("test_sendExitToChat_stops_tasks_after_the_helper_wait_limit", (t) => {
    // Scenario: a helper never ends. The function stops it after the wait.  Step 1: start that chat.
    const { pane, resultFile } = launchFakeExitChat(t, "never");
    // Step 2: close it with helper wait 3 seconds and close wait 20 seconds. It must succeed.
    const send = sendExitToFakeChat(pane, 3, 20);
    assert.equal(send.status, 0, send.stderr);
    // Step 3: the fake chat exited through the stop choice.
    assert.equal(readFileSync(resultFile, "utf8"), "exited-with-stop");
});

test("test_sendExitToChat_throws_when_the_chat_never_closes", (t) => {
    // Scenario: the chat ignores /exit.  Step 1: start a fake chat that ignores /exit.
    const { pane } = launchFakeExitChat(t, "0", "yes");
    // Step 2: close it with helper wait 2 seconds and close wait 4 seconds. It must fail.
    const send = sendExitToFakeChat(pane, 2, 4);
    assert.notEqual(send.status, 0);
});
