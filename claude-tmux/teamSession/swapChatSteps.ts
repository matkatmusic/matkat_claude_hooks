import { getDispatcherDirectory } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildDirectorPaneCommand } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { addReplacementChat } from "./teamChats.ts";
import { listIdleStateDirectories } from "./teamFolders.ts";
import { buildHandle, buildPaneEnvironmentFlags, getReplacementChatModel } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { buildHandoffFilePath, fillTemplate, removeHandoffPathMarker, sendHandoffCommandAndWaitForFile, launchChatInNewWindow, writeHandoffDoneMarker, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { sendTextThroughModOrTyping } from "../shared/chatModSend.ts";

export interface SwapArguments {
    teamName: string;
    job: string;
    oldChatName: string;
    oldSessionId: string;
}

export interface SwapRequest extends SwapArguments {
    values: Record<string, string>;
    directorJob: string;
    teamFilePath: string;
    dialogWaitSeconds: number;
    team: Team;
    oldChat: TeamChat;
    newChat: TeamChat;
}

function assertChatIsNotReplaced(teamFilePath: string, oldChat: TeamChat, oldChatName: string): void {
    if (oldChat.chatName !== oldChatName) {
        removeTeamFileLock(teamFilePath);
        throw new Error(`the chat "${oldChatName}" is already replaced by "${oldChat.chatName}"`);
    }
}

export function addReplacementChatReservation(swapArguments: SwapArguments, values: Record<string, string>): SwapRequest {
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], swapArguments.teamName);
    createTeamFileLock(teamFilePath);
    const team = readTeamFile(teamFilePath);
    const { oldChat, newChat } = addReplacementChat(team, swapArguments.job);
    assertChatIsNotReplaced(teamFilePath, oldChat, swapArguments.oldChatName);
    newChat.model = getReplacementChatModel(oldChat, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"], values);
    writeTeamFile(teamFilePath, team);
    removeTeamFileLock(teamFilePath);
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]);
    return { ...swapArguments, values, directorJob: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"], teamFilePath, dialogWaitSeconds, team, oldChat, newChat };
}

export function fetchHandoffFile(request: SwapRequest): string {
    const { team, oldChat, oldChatName, oldSessionId, values, dialogWaitSeconds } = request;
    const projectRootResult = tmux_lib.run(["git", "-C", team.workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: true });
    const idleStateDirectories = listIdleStateDirectories(team, projectRootResult.stdout.trim());
    const chatIdleStateDirectory = idleStateDirectories[idleStateDirectories.length - 1];
    const expectedHandoffFilePath = buildHandoffFilePath(chatIdleStateDirectory, oldSessionId, new Date());
    writeHandoffPathMarker(getDispatcherDirectory(), oldSessionId, expectedHandoffFilePath);
    const handoffCommand = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_COMMAND"], { sessionId: oldSessionId, handoffPath: expectedHandoffFilePath });
    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_WAIT_SECONDS"]);
    const handoffFilePath = sendHandoffCommandAndWaitForFile(oldChat.pane, oldChatName, handoffCommand, idleStateDirectories, oldSessionId, dialogWaitSeconds, handoffWaitSeconds);
    removeHandoffPathMarker(getDispatcherDirectory(), oldSessionId);
    return handoffFilePath;
}

export function markLeavingChatSessionId(request: SwapRequest): void {
    const { teamFilePath, job, oldSessionId } = request;
    writeHandoffDoneMarker(getDispatcherDirectory(), oldSessionId);
    createTeamFileLock(teamFilePath);
    const teamWithSessionId = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithSessionId, job, "leaving")!.sessionId = oldSessionId;
    writeTeamFile(teamFilePath, teamWithSessionId);
    removeTeamFileLock(teamFilePath);
}

export function getNewChatDirectory(request: SwapRequest): string {
    const { team, job, directorJob } = request;
    let newChatDirectory = team.workDirectory;
    if (team.worktreePath !== undefined) {
        if (job !== directorJob)
            newChatDirectory = team.worktreePath;
    }
    return newChatDirectory;
}

export function createNewChatPane(request: SwapRequest, startingText: string): string {
    const { teamName, job, oldChat, newChat } = request;
    const environmentFlags = buildPaneEnvironmentFlags(teamName, job, newChat.chatName);
    const paneCommand = buildDirectorPaneCommand(newChat.chatName, newChat.model, startingText);
    return launchChatInNewWindow(oldChat.pane, getNewChatDirectory(request), environmentFlags, paneCommand);
}

export function writeNewChatPane(request: SwapRequest, newPane: string): void {
    const { teamFilePath, job } = request;
    createTeamFileLock(teamFilePath);
    const teamWithPane = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithPane, job, "starting")!.pane = newPane;
    writeTeamFile(teamFilePath, teamWithPane);
    removeTeamFileLock(teamFilePath);
}

export function markNewChatActive(request: SwapRequest): void {
    const { teamFilePath, job } = request;
    createTeamFileLock(teamFilePath);
    const teamToActivate = readTeamFile(teamFilePath);
    findChatWithStatus(teamToActivate, job, "starting")!.status = "active";
    writeTeamFile(teamFilePath, teamToActivate);
    removeTeamFileLock(teamFilePath);
}

export function sendLeavingNotice(request: SwapRequest): void {
    const { values, newChat, oldChat, oldChatName, dialogWaitSeconds } = request;
    const leavingNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE"], { newHandle: buildHandle(newChat.chatName) });
    // sendTextToChat(oldChat.pane, oldChatName, leavingNotice, dialogWaitSeconds);
    sendTextThroughModOrTyping(getDispatcherDirectory(), oldChat.sessionId, oldChat.pane, oldChatName, leavingNotice, dialogWaitSeconds);
}
