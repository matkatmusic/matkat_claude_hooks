import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { listPaneLines } from "../../claude-tmux/shared/chatPane.ts";
import { listHelperPanes } from "./helperPanes.ts";
import { addFakeChat, launchFakeSession } from "./helperPanesTestHelpers.ts";

test("test_closeHelperPanes_closes_each_helper_pane_and_keeps_the_overseer", (t) => {
    const { pane, sessionName } = launchFakeSession(t, "closeHelpers");
    addFakeChat(sessionName, `${sessionName} helper 1`);
    addFakeChat(sessionName, `${sessionName} helper 2`);
    const run = executeDebtCommand("pool/closeHelperPanes.ts", [sessionName]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listHelperPanes(sessionName), []);
    assert.ok(listPaneLines("#{pane_id}").includes(pane));
});
