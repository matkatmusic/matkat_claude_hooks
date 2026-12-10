#!/usr/bin/env bun
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { waitForChatReady } from "../shared/chatPane.ts";
import { sendTextToChat } from "../shared/chatSend.ts";
import { buildHelpersCreatedNotice } from "./tmuxHelper.ts";

function main(): void {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length < 3)
        throw new Error("usage: sendHelpersCreatedNotice.ts <pane> <chatName> <helperName>...");
    const [pane, chatName, ...helperNames] = scriptArguments;
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_DIALOG_WAIT_SECONDS"]);
    const helpersCreatedNotice = `[claude-tmux] ${buildHelpersCreatedNotice(values["CLAUDE_HOOKS_CLAUDE_TMUX_HELPERS_CREATED_NOTICE"], helperNames)}`;
    waitForChatReady(pane, chatName);
    sendTextToChat(pane, chatName, helpersCreatedNotice, dialogWaitSeconds);
}

if (import.meta.main) {
    main();
}
