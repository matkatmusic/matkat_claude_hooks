// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { createTemporaryFolder, executeInBun, launchPane } from "./chatTestHelpers.ts";
import { getFakeExitChatProgram } from "./chatSendExitFakeChat.ts";

export function launchFakeExitChat(t: TestContext, helperDoneText: string, ignoresExit: string = "no"): { pane: string; receivedFile: string; resultFile: string } {
    // The helper ends after helperDoneText milliseconds. "never" never ends. "0" means no helper. ignoresExit "yes" ignores /exit.
    const testFolder = mkdtempSync(join(tmpdir(), "team-send-exit-"));
    const receivedFile = join(testFolder, "received.txt");
    const resultFile = join(testFolder, "result.txt");
    const programFile = join(testFolder, "fakeExitChat.cjs");
    writeFileSync(programFile, getFakeExitChatProgram());
    const { pane } = launchPane(t, `exit-${basename(testFolder)}`, ["node", programFile, receivedFile, resultFile, helperDoneText, ignoresExit]);
    for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++) {
        spawnSync("sleep", ["0.1"]);
    }
    assert.equal(existsSync(receivedFile), true);
    spawnSync("sleep", ["0.5"]);
    return { pane, receivedFile, resultFile };
}

export function sendExitToFakeChat(pane: string, helperWaitSeconds: number, closeWaitSeconds: number) {
    const sendCode = `import { sendExitToChat } from "./shared/chatSend.ts"; sendExitToChat(${JSON.stringify(pane)}, "test chat", ${helperWaitSeconds}, ${closeWaitSeconds});`;
    return executeInBun(sendCode);
}

export function sendExitToFakeChatWithProcessId(pane: string) {
    const sendCode = `import { sendExitToChat } from "./shared/chatSend.ts"; import { getForegroundProcessIdOfPane } from "./shared/chatPane.ts"; sendExitToChat(${JSON.stringify(pane)}, "test chat", 5, 20, getForegroundProcessIdOfPane(${JSON.stringify(pane)}));`;
    return executeInBun(sendCode);
}

// Plain tmux commands of the test and its children then reach a private server with no other session.
export function setOwnTmuxServer(t: TestContext): string {
    const socketPath = join(createTemporaryFolder(), "socket");
    const outerTmux = process.env.TMUX ?? "";
    process.env.TMUX = `${socketPath},0,0`;
    function stopOwnServer() {
        spawnSync("tmux", ["-S", socketPath, "kill-server"]);
        process.env.TMUX = outerTmux;
    }
    t.after(stopOwnServer);
    return socketPath;
}
