import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildDirectorPaneCommand } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { addReplacementChat, findDirectorChatOfJobTeam, findTeamLeader } from "./teamChats.ts";
import { listIdleStateDirectories } from "./teamFolders.ts";
import { buildHandle, buildHandleList, buildJobValueKey, buildPaneEnvironmentFlags, getReplacementChatModel } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { buildHandoffFilePath, fillTemplate, removeHandoffPathMarker, sendHandoffCommandAndWaitForFile, sendTextToChat, launchChatInNewWindow, writeHandoffDoneMarker, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { waitForChatReady } from "../shared/chatPane.ts";

interface SwapArguments {
    teamName: string;
    job: string;
    oldChatName: string;
    oldSessionId: string;
}

interface SwapRequest extends SwapArguments {
    values: Record<string, string>;
    directorJob: string;
    teamFilePath: string;
    dialogWaitSeconds: number;
    team: Team;
    oldChat: TeamChat;
    newChat: TeamChat;
}

function readSwapArguments(): SwapArguments {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 4)
        throw new Error("usage: swapChat.ts <teamName> <job> <oldChatName> <oldSessionId>");
    const [teamName, job, oldChatName, oldSessionId] = scriptArguments;
    return { teamName, job, oldChatName, oldSessionId };
}

function assertChatIsNotReplaced(teamFilePath: string, oldChat: TeamChat, oldChatName: string): void {
    if (oldChat.chatName !== oldChatName) {
        removeTeamFileLock(teamFilePath);
        throw new Error(`the chat "${oldChatName}" is already replaced by "${oldChat.chatName}"`);
    }
}

function reserveReplacementChat(swapArguments: SwapArguments, values: Record<string, string>): SwapRequest {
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

function requestHandoffFile(request: SwapRequest): string {
    const { team, oldChat, oldChatName, oldSessionId, values, dialogWaitSeconds } = request;
    const projectRootResult = tmux_lib.run(["git", "-C", team.workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: true });
    const idleStateDirectories = listIdleStateDirectories(team, projectRootResult.stdout.trim());
    const chatIdleStateDirectory = idleStateDirectories[idleStateDirectories.length - 1];
    const expectedHandoffFilePath = buildHandoffFilePath(chatIdleStateDirectory, oldSessionId, new Date());
    writeHandoffPathMarker(DISPATCHER_DIR, oldSessionId, expectedHandoffFilePath);
    const handoffCommand = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_COMMAND"], { sessionId: oldSessionId, handoffPath: expectedHandoffFilePath });
    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_WAIT_SECONDS"]);
    const handoffFilePath = sendHandoffCommandAndWaitForFile(oldChat.pane, oldChatName, handoffCommand, idleStateDirectories, oldSessionId, dialogWaitSeconds, handoffWaitSeconds);
    removeHandoffPathMarker(DISPATCHER_DIR, oldSessionId);
    return handoffFilePath;
}

function markLeavingChatSessionId(request: SwapRequest): void {
    const { teamFilePath, job, oldSessionId } = request;
    writeHandoffDoneMarker(DISPATCHER_DIR, oldSessionId);
    createTeamFileLock(teamFilePath);
    const teamWithSessionId = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithSessionId, job, "leaving")!.sessionId = oldSessionId;
    writeTeamFile(teamFilePath, teamWithSessionId);
    removeTeamFileLock(teamFilePath);
}

function findDirectorChatOfSwappedJobTeam(request: SwapRequest): TeamChat | undefined {
    const { team, job, directorJob, values } = request;
    const teamLeaderJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"];
    const parentTeam: Team | undefined = team.parentTeam === undefined ? undefined : readTeamFile(buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], team.parentTeam));
    return findDirectorChatOfJobTeam(team, parentTeam, teamLeaderJob, directorJob, job);
}

function buildTeamLeaderRolePrompt(values: Record<string, string>, directorChatOfJobTeam: TeamChat | undefined): string {
    let userQuestionRule = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_QUESTION_RULE_MODE_1"];
    if (directorChatOfJobTeam !== undefined)
        userQuestionRule = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_QUESTION_RULE_MODE_2"], { directorHandle: buildHandle(directorChatOfJobTeam.chatName) });
    return fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_PROMPT"], { maxRounds: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_REVIEW_ROUNDS"], userQuestionRule });
}

function buildDirectorRolePrompt(team: Team, values: Record<string, string>): string {
    const readFindJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"];
    const readFindChat = findChatWithStatus(team, readFindJob, "active");
    if (readFindChat === undefined)
        throw new Error(`job ${readFindJob} has no active chat`);
    return fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT"], {
        leadScript: `${import.meta.dirname}/leadJobDirectly.ts`,
        jobTeamScript: `${import.meta.dirname}/startJobTeam.ts`,
        closeTeamScript: `${import.meta.dirname}/closeJobTeam.ts`,
        maxTeams: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_TEAMS"],
        readFindHandle: buildHandle(readFindChat.chatName),
    });
}

function buildRolePrompt(request: SwapRequest, directorChatOfJobTeam: TeamChat | undefined): string {
    const { oldChat, job, directorJob, team, values } = request;
    if (oldChat.isTeamLeader === true)
        return buildTeamLeaderRolePrompt(values, directorChatOfJobTeam);
    if (job === directorJob)
        return buildDirectorRolePrompt(team, values);
    return values[buildJobValueKey(job, "PROMPT")];
}

function buildTakeoverPrompt(request: SwapRequest, handoffFilePath: string): string {
    return fillTemplate(request.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TAKEOVER_PROMPT"], {
        oldHandle: buildHandle(request.oldChatName),
        handoffPath: handoffFilePath,
        closeScript: `${import.meta.dirname}/closeChat.ts`,
        job: request.job,
        logPath: `${DISPATCHER_DIR}/claude-tmux-team-swap.log`,
    });
}

function buildStartingText(request: SwapRequest, handoffFilePath: string): string {
    const { team, job, directorJob, values } = request;
    // The old send instructions and Director text. The handle list and the new role texts replace them.
    const directorChatOfJobTeam = findDirectorChatOfSwappedJobTeam(request);
    const startingTextParts = [buildRolePrompt(request, directorChatOfJobTeam)];
    if (findTeamLeader(team) !== undefined)
        startingTextParts.push(`${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LIST_HEADER"]}\n${buildHandleList(team, values, directorChatOfJobTeam)}`);
    if (team.worktreeText !== undefined) {
        if (job !== directorJob)
            startingTextParts.push(team.worktreeText);
    }
    startingTextParts.push(buildTakeoverPrompt(request, handoffFilePath));
    return startingTextParts.join("\n\n");
}

function getNewChatDirectory(request: SwapRequest): string {
    const { team, job, directorJob } = request;
    let newChatDirectory = team.workDirectory;
    if (team.worktreePath !== undefined) {
        if (job !== directorJob)
            newChatDirectory = team.worktreePath;
    }
    return newChatDirectory;
}

function createNewChatPane(request: SwapRequest, startingText: string): string {
    const { teamName, job, oldChat, newChat } = request;
    const environmentFlags = buildPaneEnvironmentFlags(teamName, job, newChat.chatName);
    const paneCommand = buildDirectorPaneCommand(newChat.chatName, newChat.model, startingText);
    return launchChatInNewWindow(oldChat.pane, getNewChatDirectory(request), environmentFlags, paneCommand);
}

function writeNewChatPane(request: SwapRequest, newPane: string): void {
    const { teamFilePath, job } = request;
    createTeamFileLock(teamFilePath);
    const teamWithPane = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithPane, job, "starting")!.pane = newPane;
    writeTeamFile(teamFilePath, teamWithPane);
    removeTeamFileLock(teamFilePath);
}

function markNewChatActive(request: SwapRequest): void {
    const { teamFilePath, job } = request;
    createTeamFileLock(teamFilePath);
    const teamToActivate = readTeamFile(teamFilePath);
    findChatWithStatus(teamToActivate, job, "starting")!.status = "active";
    writeTeamFile(teamFilePath, teamToActivate);
    removeTeamFileLock(teamFilePath);
}

function sendLeavingNotice(request: SwapRequest): void {
    const { values, newChat, oldChat, oldChatName, dialogWaitSeconds } = request;
    const leavingNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE"], { newHandle: buildHandle(newChat.chatName) });
    sendTextToChat(oldChat.pane, oldChatName, leavingNotice, dialogWaitSeconds);
}

function main(): void {
    const swapArguments = readSwapArguments();
    const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    const request = reserveReplacementChat(swapArguments, values);
    const handoffFilePath = requestHandoffFile(request);
    markLeavingChatSessionId(request);
    const newPane = createNewChatPane(request, buildStartingText(request, handoffFilePath));
    writeNewChatPane(request, newPane);
    waitForChatReady(newPane, request.newChat.chatName);
    markNewChatActive(request);
    sendLeavingNotice(request);
    // closeChat.ts sends the replaced notice now, before it ends the old chat.
    console.log(`swapped "${request.oldChatName}" for "${request.newChat.chatName}"`);
}

if (import.meta.main) {
    main();
}
