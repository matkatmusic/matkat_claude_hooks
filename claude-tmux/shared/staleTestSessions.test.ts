// A test run that is killed leaves its tmux sessions open. The next run closes them.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { launchPane } from "./chatTestHelpers.ts";
import { launchFakeChat } from "./chatSendTestHelpers.ts";
import { closeSessionsOfDeadTestRuns } from "./staleTestSessions.ts";
import { createSession, existsSession, readDeadProcessId } from "./staleTestSessionsTestHelpers.ts";

test("test_a_session_of_a_dead_run_is_closed", (t) => {
    // Scenario: the sweep closes a session that carries the id of a dead process.
    const namePrefix = `sweepTest${process.pid}`;
    const sessionName = `${namePrefix}-${readDeadProcessId()}-old`;
    createSession(t, sessionName);
    closeSessionsOfDeadTestRuns(namePrefix);
    assert.equal(existsSession(sessionName), false);
});

test("test_a_session_of_a_live_run_stays_open", (t) => {
    // Scenario: the sweep keeps a session that carries the id of a running process.
    const namePrefix = `sweepTest${process.pid}`;
    const sessionName = `${namePrefix}-${process.pid}-live`;
    createSession(t, sessionName);
    closeSessionsOfDeadTestRuns(namePrefix);
    assert.equal(existsSession(sessionName), true);
});

test("test_a_session_with_another_prefix_stays_open", (t) => {
    // Scenario: the sweep closes only sessions of its own prefix.
    const namePrefix = `sweepTest${process.pid}`;
    const sessionName = `otherSweepTest${process.pid}-${readDeadProcessId()}-old`;
    createSession(t, sessionName);
    closeSessionsOfDeadTestRuns(namePrefix);
    assert.equal(existsSession(sessionName), true);
});

test("test_launching_a_pane_closes_the_session_of_a_dead_run", (t) => {
    // Scenario: a test that launches a chat pane first closes old sessions of killed runs.
    const sessionName = `chatSwap-test-${readDeadProcessId()}-old${process.pid}`;
    createSession(t, sessionName);
    launchPane(t, "sweep", ["sleep", "60"]);
    assert.equal(existsSession(sessionName), false);
});

test("test_launching_a_fake_chat_closes_the_session_of_a_dead_run", (t) => {
    // Scenario: a test that launches a fake chat first closes old sessions of killed runs.
    const sessionName = `teamSend-test-${readDeadProcessId()}-old${process.pid}`;
    createSession(t, sessionName);
    launchFakeChat(t, "0");
    assert.equal(existsSession(sessionName), false);
});
