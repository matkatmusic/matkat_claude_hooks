import { readdirSync } from "node:fs";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildChatName, buildDetachedSizeFlags, buildDirectorPaneCommand } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { countLiveJobTeams, findTeamLeader } from "./teamChats.ts";
import { buildHandle, buildHandleList, buildJobValueKey, buildMessageWithRoleText, buildPaneEnvironmentFlags } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { sendTextToChat } from "../shared/chatSend.ts";
// launchChatInNewWindow replaces startChatPane
import { fillTemplate, launchChatInNewWindow } from "../shared/chatSwap.ts";
import { launchHelperChats } from "./teamStart.ts";
import { addJobWorktree } from "./teamWorktree.ts";

interface JobRequest {
    values: Record<string, string>;
    stateDirectory: string;
    teamFilePath: string;
    team: Team;
    directorChat: TeamChat;
    jobName: string;
    jobText: string;
}

interface JobTeamLaunch extends JobRequest {
    isFirstJob: boolean;
    jobTeamName: string;
    jobTeamFilePath: string;
    worktreePath: string;
    branch: string;
    worktreeSection: string;
    teamLeaderChat: TeamChat;
}

function readTeamEnvironment(): { teamName: string; ownJob: string } {
    const teamName = process.env.CLAUDE_TMUX_TEAM_NAME;
    const ownJob = process.env.CLAUDE_TMUX_TEAM_JOB;
    if (teamName === undefined)
        throw new Error("startJobTeam.ts must run inside a claude-tmux team chat");
    if (ownJob === undefined)
        throw new Error("startJobTeam.ts must run inside a claude-tmux team chat");
    return { teamName, ownJob };
}

function readJobArguments(ownJob: string, values: Record<string, string>): { jobName: string; jobText: string } {
    const scriptArguments = process.argv.slice(2);
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    if (ownJob !== directorJob)
        throw new Error("only the Director can run startJobTeam.ts");
    if (scriptArguments.length !== 2)
        throw new Error('usage: startJobTeam.ts "JOB-NAME" "JOB-TEXT"');
    const [jobName, jobText] = scriptArguments;
    return { jobName, jobText };
}

function findDirectorChat(team: Team, values: Record<string, string>): TeamChat {
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    const directorChat = findChatWithStatus(team, directorJob, "active");
    if (directorChat === undefined)
        throw new Error(`job ${directorJob} has no active chat`);
    return directorChat;
}

function listChildTeams(stateDirectory: string, team: Team): Team[] {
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

function listLiveSessionNamesBelowTeamLimit(team: Team, stateDirectory: string, values: Record<string, string>): string[] {
    const childTeams = listChildTeams(stateDirectory, team);
    const sessionListResult = tmux_lib.run(["tmux", "list-sessions", "-F", "#{session_name}"], { capture_output: true, text: true, check: true });
    const liveSessionNames = sessionListResult.stdout.split("\n");
    const maxTeams = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_TEAMS"]);
    const liveJobTeamCount = countLiveJobTeams(team, childTeams, liveSessionNames);
    if (liveJobTeamCount >= maxTeams)
        throw new Error(`the limit of ${maxTeams} teams is reached`);
    return liveSessionNames;
}

function getJobTeamName(team: Team, jobName: string, isFirstJob: boolean, liveSessionNames: string[]): string {
    const jobTeamName = isFirstJob ? team.teamName : `${team.teamName} ${jobName}`;
    if (!isFirstJob) {
        const jobTeamSessionIsLive = liveSessionNames.includes(jobTeamName);
        if (jobTeamSessionIsLive)
            throw new Error(`team ${jobTeamName} already exists`);
    }
    return jobTeamName;
}

function buildTeamLeaderChat(jobTeamName: string, values: Record<string, string>): TeamChat {
    const teamLeaderJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"];
    const teamLeaderChatName = buildChatName(jobTeamName, teamLeaderJob, 1);
    return { job: teamLeaderJob, chatNumber: 1, chatName: teamLeaderChatName, pane: "", model: values[buildJobValueKey(teamLeaderJob, "MODEL")], status: "starting", needsRoleText: true, isTeamLeader: true };
}

function buildJobTeamLaunch(request: JobRequest, liveSessionNames: string[]): JobTeamLaunch {
    const { values, stateDirectory, team, jobName } = request;
    const isFirstJob = findTeamLeader(team) === undefined;
    const jobTeamName = getJobTeamName(team, jobName, isFirstJob, liveSessionNames);
    const { worktreePath, branch, baseBranch } = addJobWorktree(team.workDirectory, team.teamName, jobName);
    const worktreeSection = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WORKTREE_TEXT"], { worktreePath, branch, baseBranch });
    const jobTeamFilePath = buildTeamFilePath(stateDirectory, jobTeamName);
    const teamLeaderChat = buildTeamLeaderChat(jobTeamName, values);
    return { ...request, isFirstJob, jobTeamName, jobTeamFilePath, worktreePath, branch, worktreeSection, teamLeaderChat };
}

function addTeamLeaderChatToOwnTeamFile(launch: JobTeamLaunch): void {
    const { teamFilePath, teamLeaderChat, worktreePath, worktreeSection } = launch;
    createTeamFileLock(teamFilePath);
    const teamToAddLeader = readTeamFile(teamFilePath);
    teamToAddLeader.chats.push(teamLeaderChat);
    teamToAddLeader.worktreePath = worktreePath;
    teamToAddLeader.worktreeText = worktreeSection;
    writeTeamFile(teamFilePath, teamToAddLeader);
    removeTeamFileLock(teamFilePath);
}

function writeTeamLeaderPaneToOwnTeamFile(launch: JobTeamLaunch): void {
    const { teamFilePath, teamLeaderChat, values } = launch;
    createTeamFileLock(teamFilePath);
    const teamWithLeaderPane = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithLeaderPane, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"], "starting")!.pane = teamLeaderChat.pane;
    writeTeamFile(teamFilePath, teamWithLeaderPane);
    removeTeamFileLock(teamFilePath);
}

function createTeamLeaderPaneInOwnTeam(launch: JobTeamLaunch, environmentFlags: string[], paneCommand: string): void {
    addTeamLeaderChatToOwnTeamFile(launch);
    // startChatPane replaces the split-window command and the tiled layout
    launch.teamLeaderChat.pane = launchChatInNewWindow(launch.directorChat.pane, launch.team.workDirectory, environmentFlags, paneCommand);
    writeTeamLeaderPaneToOwnTeamFile(launch);
}

function createTeamLeaderSession(launch: JobTeamLaunch, environmentFlags: string[], paneCommand: string): void {
    const { jobTeamName, jobTeamFilePath, team, worktreePath, worktreeSection, teamLeaderChat, values } = launch;
    // jobTeam below also holds worktreePath and worktreeText
    const jobTeam: Team = { teamName: jobTeamName, workDirectory: worktreePath, parentTeam: team.teamName, worktreePath, worktreeText: worktreeSection, chats: [teamLeaderChat] };
    const newSessionCommand = ["tmux", "new-session", "-d", ...buildDetachedSizeFlags(values), "-P", "-F", "#{pane_id}", "-s", jobTeamName, "-c", worktreePath, ...environmentFlags, paneCommand];
    const newSessionResult = tmux_lib.run(newSessionCommand, { capture_output: true, text: true, check: true });
    teamLeaderChat.pane = newSessionResult.stdout.trim();
    createTeamFileLock(jobTeamFilePath);
    writeTeamFile(jobTeamFilePath, jobTeam);
    removeTeamFileLock(jobTeamFilePath);
    launchHelperChats(jobTeamFilePath, teamLeaderChat.pane, values);
}

function createTeamLeaderPane(launch: JobTeamLaunch): void {
    const { jobTeamName, teamLeaderChat, values } = launch;
    const environmentFlags = buildPaneEnvironmentFlags(jobTeamName, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"], teamLeaderChat.chatName);
    const paneCommand = buildDirectorPaneCommand(teamLeaderChat.chatName, teamLeaderChat.model, "");
    if (launch.isFirstJob) {
        createTeamLeaderPaneInOwnTeam(launch, environmentFlags, paneCommand);
        return;
    }
    createTeamLeaderSession(launch, environmentFlags, paneCommand);
}

function markTeamLeaderActive(launch: JobTeamLaunch): void {
    const { jobTeamFilePath, teamLeaderChat, values } = launch;
    console.log(`Starting ${teamLeaderChat.chatName}. Waiting for the chat to be ready.`);
    const readinessCode = tmux_lib.tmux_waitForClaudeReadiness(teamLeaderChat.pane);
    if (readinessCode !== 0)
        throw new Error(`${teamLeaderChat.chatName} did not become ready in pane ${teamLeaderChat.pane}`);
    createTeamFileLock(jobTeamFilePath);
    const teamToActivateLeader = readTeamFile(jobTeamFilePath);
    findChatWithStatus(teamToActivateLeader, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"], "starting")!.status = "active";
    writeTeamFile(jobTeamFilePath, teamToActivateLeader);
    removeTeamFileLock(jobTeamFilePath);
}

function buildJobTeamSharedText(launch: JobTeamLaunch): string {
    const { jobTeamFilePath, values, directorChat, jobText, worktreeSection } = launch;
    const jobTeamToSend = readTeamFile(jobTeamFilePath);
    const jobSection = `${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOB_HEADER"]}\n${jobText}`;
    // worktreeSection moved up, directly after addJobWorktree
    const handleSection = `${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LIST_HEADER"]}\n${buildHandleList(jobTeamToSend, values, directorChat)}`;
    return [jobSection, worktreeSection, handleSection].join("\n\n");
}

function clearNeedsRoleText(jobTeamFilePath: string, job: string): void {
    createTeamFileLock(jobTeamFilePath);
    const teamWithRoleTextSent = readTeamFile(jobTeamFilePath);
    findChatWithStatus(teamWithRoleTextSent, job, "active")!.needsRoleText = false;
    writeTeamFile(jobTeamFilePath, teamWithRoleTextSent);
    removeTeamFileLock(jobTeamFilePath);
}

function sendRoleTextToHelperChats(launch: JobTeamLaunch, sharedText: string): void {
    const { jobTeamFilePath, values } = launch;
    const jobTeamToSend = readTeamFile(jobTeamFilePath);
    for (const job of values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",")) {
        const helperChat = findChatWithStatus(jobTeamToSend, job, "active");
        if (helperChat === undefined)
            throw new Error(`job ${job} has no active chat`);
        const helperText = buildMessageWithRoleText(helperChat, values[buildJobValueKey(job, "PROMPT")], sharedText);
        sendTextToChat(helperChat.pane, helperChat.chatName, helperText, Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]));
        clearNeedsRoleText(jobTeamFilePath, job);
    }
}

function sendRoleTextToTeamLeader(launch: JobTeamLaunch, sharedText: string): void {
    const { jobTeamFilePath, directorChat, teamLeaderChat, values } = launch;
    const directorHandle = buildHandle(directorChat.chatName);
    const userQuestionRule = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_QUESTION_RULE_MODE_2"], { directorHandle });
    const teamLeaderPrompt = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_PROMPT"], { maxRounds: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_REVIEW_ROUNDS"], userQuestionRule });
    sendTextToChat(teamLeaderChat.pane, teamLeaderChat.chatName, [teamLeaderPrompt, sharedText].join("\n\n"), Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]));
    clearNeedsRoleText(jobTeamFilePath, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"]);
}

function launchJobTeam(request: JobRequest, liveSessionNames: string[]): void {
    const launch = buildJobTeamLaunch(request, liveSessionNames);
    createTeamLeaderPane(launch);
    markTeamLeaderActive(launch);
    const sharedText = buildJobTeamSharedText(launch);
    sendRoleTextToHelperChats(launch, sharedText);
    sendRoleTextToTeamLeader(launch, sharedText);
    console.log(`Started the team "${launch.jobTeamName}" in ${launch.worktreePath} on the branch ${launch.branch}.`);
}

function main(): void {
    const { teamName, ownJob } = readTeamEnvironment();
    const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    const { jobName, jobText } = readJobArguments(ownJob, values);
    const stateDirectory = values["CLAUDE_HOOKS_SESSION_STATE_DIR"];
    const teamFilePath = buildTeamFilePath(stateDirectory, teamName);
    const team = readTeamFile(teamFilePath);
    const directorChat = findDirectorChat(team, values);
    const liveSessionNames = listLiveSessionNamesBelowTeamLimit(team, stateDirectory, values);
    launchJobTeam({ values, stateDirectory, teamFilePath, team, directorChat, jobName, jobText }, liveSessionNames);
}

if (import.meta.main) {
    main();
}
