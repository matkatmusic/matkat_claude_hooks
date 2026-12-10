import { rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { fillTemplate, removeHandoffPathMarker, writeSwapFailedMarker } from "../shared/chatSwap.ts";
import { closePaneIfOpen } from "../shared/chatPane.ts";
import { buildTeamFilePath, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import type { TeamChat } from "./teamFile.ts";
import { removeReplacementChat } from "./teamChats.ts";

function readScriptArguments(): [string, string, string, string] {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 4)
        throw new Error("usage: swapFailed.ts <teamName> <job> <oldChatName> <oldSessionId>");
    const [teamName, job, oldChatName, oldSessionId] = scriptArguments;
    return [teamName, job, oldChatName, oldSessionId];
}

function removeReplacementFromTeamFile(teamFilePath: string, job: string, oldChatName: string): { removedChat: TeamChat | undefined; oldChatPane: string } {
    createTeamFileLock(teamFilePath);
    const team = readTeamFile(teamFilePath);
    const removedChat = removeReplacementChat(team, job, oldChatName);
    writeTeamFile(teamFilePath, team);
    removeTeamFileLock(teamFilePath);

    let oldChatPane = "";
    for (const chat of team.chats) {
        if (chat.chatName === oldChatName)
            oldChatPane = chat.pane;
    }
    return { removedChat, oldChatPane };
}

function clearFailedSwap(removedChat: TeamChat, oldSessionId: string): void {
    rmSync(`${getDispatcherDirectory()}/handoff-done/${oldSessionId}`, { force: true });
    removeHandoffPathMarker(getDispatcherDirectory(), oldSessionId);
    writeSwapFailedMarker(getDispatcherDirectory(), oldSessionId);

    if (removedChat.pane !== "")
        closePaneIfOpen(removedChat.pane);
}

function notifyClientsOfFailedSwap(oldChatPane: string, failedNotice: string): void {
    const sessionIdResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", oldChatPane, "#{session_id}"], { capture_output: true, text: true, check: true });
    const clientListResult = tmux_lib.run(["tmux", "list-clients", "-t", sessionIdResult.stdout.trim(), "-F", "#{client_name}"], { capture_output: true, text: true, check: true });
    for (const clientName of clientListResult.stdout.split("\n")) {
        if (clientName !== "")
            tmux_lib.run(["tmux", "display-message", "-d", "10000", "-c", clientName, failedNotice], { capture_output: true, text: true, check: true });
    }
}

function main(): void {
    const [teamName, job, oldChatName, oldSessionId] = readScriptArguments();
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], teamName);
    const { removedChat, oldChatPane } = removeReplacementFromTeamFile(teamFilePath, job, oldChatName);
    if (removedChat === undefined) {
        console.log(`swap of "${oldChatName}" failed after the new chat became active. See the log.`);
        process.exit(0);
    }
    clearFailedSwap(removedChat, oldSessionId);
    const failedNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_SWAP_FAILED_NOTICE"], { job, logPath: `${import.meta.dirname}/../../dispatcher/claude-tmux-team-swap.log` });
    notifyClientsOfFailedSwap(oldChatPane, failedNotice);
    console.log(`swap of "${oldChatName}" failed and was undone`);
}

if (import.meta.main) {
    main();
}
