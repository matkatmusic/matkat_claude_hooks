import { rmSync } from "node:fs";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { fillTemplate, removeHandoffPathMarker, writeSwapFailedMarker } from "../shared/chatSwap.ts";
import { closePaneIfOpen } from "../shared/chatPane.ts";
import { buildTeamFilePath, lockTeamFile, readTeamFile, unlockTeamFile, writeTeamFile } from "./teamFile.ts";
import { undoReplacementChat } from "./teamChats.ts";

function main(): void {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 4)
        throw new Error("usage: swapFailed.ts <teamName> <job> <oldChatName> <oldSessionId>");
    const [teamName, job, oldChatName, oldSessionId] = scriptArguments;

    const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], teamName);

    lockTeamFile(teamFilePath);
    const team = readTeamFile(teamFilePath);
    const removedChat = undoReplacementChat(team, job, oldChatName);
    writeTeamFile(teamFilePath, team);
    unlockTeamFile(teamFilePath);


    if (removedChat === undefined) {
        console.log(`swap of "${oldChatName}" failed after the new chat became active. See the log.`);
        process.exit(0);
    }

    rmSync(`${DISPATCHER_DIR}/handoff-done/${oldSessionId}`, { force: true });
    removeHandoffPathMarker(DISPATCHER_DIR, oldSessionId);
    writeSwapFailedMarker(DISPATCHER_DIR, oldSessionId);

    if (removedChat.pane !== "")
        closePaneIfOpen(removedChat.pane);

    let oldChatPane = "";
    for (const chat of team.chats) {
        if (chat.chatName === oldChatName)
            oldChatPane = chat.pane;
    }
    const failedNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_SWAP_FAILED_NOTICE"], { job, logPath: `${import.meta.dirname}/../../dispatcher/claude-tmux-team-swap.log` });
    const sessionIdResult = tmux_lib.run(["tmux", "display-message", "-p", "-t", oldChatPane, "#{session_id}"], { capture_output: true, text: true, check: true });
    const clientListResult = tmux_lib.run(["tmux", "list-clients", "-t", sessionIdResult.stdout.trim(), "-F", "#{client_name}"], { capture_output: true, text: true, check: true });
    for (const clientName of clientListResult.stdout.split("\n")) {
        if (clientName !== "")
            tmux_lib.run(["tmux", "display-message", "-d", "10000", "-c", clientName, failedNotice], { capture_output: true, text: true, check: true });
    }

    console.log(`swap of "${oldChatName}" failed and was undone`);
}

if (import.meta.main) {
    main();
}
