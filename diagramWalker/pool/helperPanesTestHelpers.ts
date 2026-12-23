// test-helpers
import type { TestContext } from "node:test";
import { spawnSync } from "node:child_process";
import { buildSingleChatPaneCommand } from "../../claude-tmux/individualSession/singleChat.ts";
import { addBackgroundWindow } from "../../claude-tmux/shared/chatPaneTestHelpers.ts";
import { launchPane } from "../../claude-tmux/shared/chatTestHelpers.ts";

// The built command is only an argument of sh: tmux shows it in the start command, but no chat starts.
export function buildFakeChatCommand(chatName: string, startingText: string = "", screenText: string = ""): string[] {
    return ["sh", "-c", `printf '${screenText}'; sleep 60`, "sh", buildSingleChatPaneCommand(chatName, "sonnet", startingText)];
}

export function launchFakeSession(t: TestContext, caseName: string): { pane: string; sessionName: string } {
    return launchPane(t, caseName, ["sleep", "60"]);
}

export function addFakeChat(sessionName: string, chatName: string, startingText: string = "", screenText: string = ""): string {
    const pane = addBackgroundWindow(sessionName, buildFakeChatCommand(chatName, startingText, screenText));
    spawnSync("sleep", ["0.5"]);
    return pane;
}
