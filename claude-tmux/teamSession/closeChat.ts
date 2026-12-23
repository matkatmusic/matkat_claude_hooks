import { readdirSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { removeChat } from "./teamChats.ts";
import { listReplacedNoticeChats } from "./teamNotices.ts";
import { buildHandle } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { fillTemplate, removeHandoffDoneMarker, wrapShellWord } from "../shared/chatSwap.ts";
import { waitForIdleChatAndClearInputBox } from "../shared/chatPane.ts";
// import { sendExitToChat, sendTextToChat } from "../shared/chatSend.ts";
import { sendExitToChat } from "../shared/chatSend.ts";
import { sendTextThroughModOrTyping } from "../shared/chatModSend.ts";

type OldChat = TeamChat & { sessionId: string };

function getJobFromArguments(): string {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 1)
        throw new Error("usage: closeChat.ts <job>");
    return scriptArguments[0];
}

function getTeamNameForJob(job: string): string {
    const teamName = process.env.CLAUDE_TMUX_TEAM_NAME;
    const ownJob = process.env.CLAUDE_TMUX_TEAM_JOB;
    if (teamName === undefined)
        throw new Error("closeChat.ts must run inside a claude-tmux team chat");
    if (ownJob === undefined)
        throw new Error("closeChat.ts must run inside a claude-tmux team chat");
    if (ownJob !== job)
        throw new Error(`only the chat of job ${job} can close its old chat`);
    return teamName;
}

function launchCloseInBackgroundAndExit(teamName: string, job: string): never {
    const logPath = `${getDispatcherDirectory()}/claude-tmux-team-swap.log`;
    const environmentWords = `CLAUDE_TMUX_TEAM_NAME=${wrapShellWord(teamName)} CLAUDE_TMUX_TEAM_JOB=${wrapShellWord(job)} CLAUDE_TMUX_TEAM_CLOSE_IN_BACKGROUND=1`;
    const backgroundCommand = `${environmentWords} bun ${wrapShellWord(import.meta.filename)} ${wrapShellWord(job)} >> ${wrapShellWord(logPath)} 2>&1`;
    tmux_lib.run(["tmux", "run-shell", "-b", backgroundCommand], { capture_output: true, text: true, check: true });
    console.log(`the close of the old chat of job ${job} runs in the background. The old chat closes when it is idle. Errors go to the file ${logPath}`);
    process.exit(0);
}

function readTeamFileUnderLock(teamFilePath: string): Team {
    createTeamFileLock(teamFilePath);
    const team = readTeamFile(teamFilePath);
    removeTeamFileLock(teamFilePath);
    return team;
}

function getOldChat(team: Team, job: string): OldChat {
    const oldChat = findChatWithStatus(team, job, "leaving");
    if (oldChat === undefined)
        throw new Error(`job ${job} has no old chat`);
    const oldSessionId = oldChat.sessionId;
    if (oldSessionId === undefined)
        throw new Error(`"${oldChat.chatName}" has no session id in the team file`);
    return { ...oldChat, sessionId: oldSessionId };
}

function getParentTeam(team: Team, stateDirectory: string): Team | undefined {
    if (team.parentTeam === undefined)
        return undefined;
    return readTeamFile(buildTeamFilePath(stateDirectory, team.parentTeam));
}

function listChildTeams(team: Team, stateDirectory: string): Team[] {
    const childTeams: Team[] = [];
    for (const fileName of readdirSync(`${stateDirectory}/claude-tmux-team`)) {
        const isTeamFile = fileName.endsWith(".json");
        if (isTeamFile) {
            const otherTeam = readTeamFile(`${stateDirectory}/claude-tmux-team/${fileName}`);
            if (otherTeam.parentTeam === team.teamName)
                childTeams.push(otherTeam);
        }
    }
    return childTeams;
}

function listLiveSessionNames(): string[] {
    const sessionListResult = tmux_lib.run(["tmux", "list-sessions", "-F", "#{session_name}"], { capture_output: true, text: true, check: true });
    return sessionListResult.stdout.split("\n");
}

export function sendReplacedNoticesToChats(team: Team, oldChat: OldChat, job: string, values: Record<string, string>): void {
    const newChat = findChatWithStatus(team, job, "active");
    if (newChat === undefined)
        throw new Error(`job ${job} has no active chat`);
    const replacedNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_REPLACED_NOTICE"], { oldHandle: buildHandle(oldChat.chatName), newHandle: buildHandle(newChat.chatName) });
    const stateDirectory = values["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    const parentTeam = getParentTeam(team, stateDirectory);
    const childTeams = listChildTeams(team, stateDirectory);
    const liveSessionNames = listLiveSessionNames();
    const noticeChats = listReplacedNoticeChats(team, oldChat, newChat.chatName, parentTeam, childTeams, liveSessionNames, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"], values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"]);
    for (const noticeChat of noticeChats)
        // sendTextToChat(noticeChat.pane, noticeChat.chatName, replacedNotice, Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]));
        sendTextThroughModOrTyping(getDispatcherDirectory(), noticeChat.sessionId, noticeChat.pane, noticeChat.chatName, replacedNotice, Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]));
}

function closeOldChat(oldChat: OldChat, values: Record<string, string>): void {
    // Runs in the background, so wait for the old chat without a limit.
    waitForIdleChatAndClearInputBox(oldChat.pane, oldChat.chatName, Number.POSITIVE_INFINITY);
    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_WAIT_SECONDS"]);
    const closeWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_CLOSE_WAIT_SECONDS"]);
    sendExitToChat(oldChat.pane, oldChat.chatName, handoffWaitSeconds, closeWaitSeconds);
}

function removeOldChatFromTeam(teamFilePath: string, oldChat: OldChat, job: string, values: Record<string, string>): void {
    // // tmux_paneExists answers true for a missing pane, so list the panes instead
    createTeamFileLock(teamFilePath);
    const teamToShrink = readTeamFile(teamFilePath);
    removeChat(teamToShrink, oldChat.chatName);
    writeTeamFile(teamFilePath, teamToShrink);
    removeTeamFileLock(teamFilePath);
    removeHandoffDoneMarker(getDispatcherDirectory(), oldChat.sessionId);
    const activeChat = findChatWithStatus(teamToShrink, job, "active")!;
    tmux_lib.tmux_selectLayout(activeChat.pane, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WINDOW_LAYOUT"]);
    console.log(`closed "${oldChat.chatName}"`);
}

function main(): void {
    const job = getJobFromArguments();
    const teamName = getTeamNameForJob(job);
    const isBackgroundRun = process.env.CLAUDE_TMUX_TEAM_CLOSE_IN_BACKGROUND === "1";
    if (!isBackgroundRun)
        launchCloseInBackgroundAndExit(teamName, job);
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], teamName);
    const team = readTeamFileUnderLock(teamFilePath);
    const oldChat = getOldChat(team, job);
    sendReplacedNoticesToChats(team, oldChat, job, values);
    closeOldChat(oldChat, values);
    removeOldChatFromTeam(teamFilePath, oldChat, job, values);
}

if (import.meta.main) {
    main();
}
