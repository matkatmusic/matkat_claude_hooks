import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { writeSwapRecord, buildSwapRecordPath } from "../../claude-tmux/individualSession/singleChat.ts";
import { createTemporaryFolder } from "../../claude-tmux/shared/chatTestHelpers.ts";
import { existsHelperSwapRecord, listFreeHelperPanes, listHelperPanes } from "./helperPanes.ts";
import { addFakeChat, launchFakeSession } from "./helperPanesTestHelpers.ts";

test("test_listHelperPanes_lists_helpers_and_not_the_overseer", (t: TestContext) => {
    // Step 1: a session with a space and hyphens in its name holds an overseer, a helper and a plain pane.
    const { sessionName } = launchFakeSession(t, "list helpers");
    addFakeChat(sessionName, `${sessionName} 1`);
    const helperPane = addFakeChat(sessionName, `${sessionName} helper 1`);
    // Step 2: another session holds a pane with a helper name of the first session.
    const other = launchFakeSession(t, "list other");
    addFakeChat(other.sessionName, `${sessionName} helper 9`);
    // Step 3: only the helper of this session is listed.
    assert.deepEqual(listHelperPanes(sessionName), [{ pane: helperPane, chatName: `${sessionName} helper 1` }]);
});

test("test_listHelperPanes_reads_the_name_of_a_pane_made_by_a_swap", (t: TestContext) => {
    // Step 1: a swapped helper has a new number and a takeover prompt of two lines.
    const { sessionName } = launchFakeSession(t, "swapped");
    const newPane = addFakeChat(sessionName, `${sessionName} helper 12`, "Take over.\nRead the file.");
    // Step 2: the new name is read.
    assert.deepEqual(listHelperPanes(sessionName), [{ pane: newPane, chatName: `${sessionName} helper 12` }]);
});

test("test_listHelperPanes_ignores_the_old_chat_name_in_a_takeover_prompt", (t: TestContext) => {
    // Step 1: the prompt of the new chat holds --name with the old chat name.
    const { sessionName } = launchFakeSession(t, "takeover");
    const newPane = addFakeChat(sessionName, `${sessionName} helper 3`, `Take over from --name '${sessionName} helper 2'`);
    // Step 2: only the first --name value counts.
    assert.deepEqual(listHelperPanes(sessionName), [{ pane: newPane, chatName: `${sessionName} helper 3` }]);
});

test("test_existsHelperSwapRecord_is_true_while_a_helper_swaps", () => {
    // Step 1: no swap has run yet, so the record folder is missing.
    const stateDirectory = createTemporaryFolder();
    assert.equal(existsHelperSwapRecord("debt-a b", stateDirectory), false);
    // Step 2: a record of the overseer and one of another session do not count.
    writeSwapRecord(buildSwapRecordPath(stateDirectory, "one"), { newChatName: "debt-a b 2", newPane: "", isNewChatReady: false });
    writeSwapRecord(buildSwapRecordPath(stateDirectory, "two"), { newChatName: "other helper 2", newPane: "", isNewChatReady: false });
    assert.equal(existsHelperSwapRecord("debt-a b", stateDirectory), false);
    // Step 3: a record of a helper of this session counts.
    writeSwapRecord(buildSwapRecordPath(stateDirectory, "three"), { newChatName: "debt-a b helper 2", newPane: "", isNewChatReady: false });
    assert.equal(existsHelperSwapRecord("debt-a b", stateDirectory), true);
});

test("test_listFreeHelperPanes_leaves_out_a_busy_screen", (t: TestContext) => {
    // Step 1: one helper shows an empty box, one shows the interrupt hint below its box.
    const { sessionName } = launchFakeSession(t, "busy");
    const idlePane = addFakeChat(sessionName, "idle", "", "❯ \\n");
    const busyPane = addFakeChat(sessionName, "busy", "", "❯ \\n\\033[2mesc to interrupt\\033[0m\\n");
    // Step 2: only the idle pane is free.
    const panes = [{ pane: idlePane, chatName: "idle" }, { pane: busyPane, chatName: "busy" }];
    assert.deepEqual(listFreeHelperPanes(panes, []), [panes[0]]);
});

test("test_listFreeHelperPanes_leaves_out_a_pane_with_an_open_job", (t: TestContext) => {
    // Step 1: two idle helpers. One of them is in an open job.
    const { sessionName } = launchFakeSession(t, "job");
    const panes = [{ pane: addFakeChat(sessionName, "a", "", "❯ \\n"), chatName: "a" }, { pane: addFakeChat(sessionName, "b", "", "❯ \\n"), chatName: "b" }];
    // Step 2: only the other helper is free.
    assert.deepEqual(listFreeHelperPanes(panes, [{ chatName: "a" }]), [panes[1]]);
});

test("test_listFreeHelperPanes_keeps_a_pane_that_shows_a_dim_suggestion", (t: TestContext) => {
    // Step 1: an idle chat shows dim suggestion text in its empty box.
    const { sessionName } = launchFakeSession(t, "dim");
    const panes = [{ pane: addFakeChat(sessionName, "a", "", "❯ \\033[2mtry this\\033[0m\\n"), chatName: "a" }];
    // Step 2: the pane is free.
    assert.deepEqual(listFreeHelperPanes(panes, []), panes);
});
