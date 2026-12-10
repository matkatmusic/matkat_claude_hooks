import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildTeamFilePath, readTeamFile } from "./teamFile.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { findPlanAuditorToWaitFor, findTeamLeader, listChatsInSwap } from "./teamChats.ts";
import { buildTranscriptDirectory, findSessionIdOfChat, listIdleStateDirectories } from "./teamFolders.ts";
import { buildHandoffFilePath, fillTemplate, removeHandoffPathMarker, sendHandoffCommandAndWaitForFile, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { waitForIdleChat } from "../shared/chatPane.ts";

function getJobNameFromArguments(): string {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 1)
        throw new Error('usage: closeJobTeam.ts "JOB-NAME"');
    return scriptArguments[0];
}

function getTeamNameOfDirector(values: Record<string, string>): string {
    const teamName = process.env.CLAUDE_TMUX_TEAM_NAME;
    const ownJob = process.env.CLAUDE_TMUX_TEAM_JOB;
    if (teamName === undefined)
        throw new Error("closeJobTeam.ts must run inside a claude-tmux team chat");
    if (ownJob === undefined)
        throw new Error("closeJobTeam.ts must run inside a claude-tmux team chat");
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    if (ownJob !== directorJob)
        throw new Error("only the Director can run closeJobTeam.ts");
    return teamName;
}

function readJobTeam(jobTeamName: string, teamName: string, stateDirectory: string): Team {
    const jobTeamFilePath = buildTeamFilePath(stateDirectory, jobTeamName);
    const jobTeamFileExists = existsSync(jobTeamFilePath);
    if (!jobTeamFileExists)
        throw new Error(`team ${jobTeamName} has no team file. This script closes only a job team with its own tmux session`);
    const jobTeam = readTeamFile(jobTeamFilePath);
    if (jobTeam.parentTeam !== teamName)
        throw new Error(`team ${jobTeamName} is not a job team of ${teamName}`);
    return jobTeam;
}

function getTeamLeaderOfClosableJobTeam(jobTeam: Team, jobTeamName: string): TeamChat {
    const sessionListResult = tmux_lib.run(["tmux", "list-sessions", "-F", "#{session_name}"], { capture_output: true, text: true, check: true });
    const liveSessionNames = sessionListResult.stdout.split("\n");
    const hasLiveSession = liveSessionNames.includes(jobTeamName);
    if (!hasLiveSession)
        throw new Error(`team ${jobTeamName} has no tmux session`);
    const chatsInSwap = listChatsInSwap(jobTeam);
    if (chatsInSwap.length > 0)
        throw new Error(`a chat swap is in progress in team ${jobTeamName}: ${chatsInSwap[0].chatName}`);
    const teamLeader = findTeamLeader(jobTeam);
    if (teamLeader === undefined)
        throw new Error(`team ${jobTeamName} has no team leader`);
    return teamLeader;
}

function waitForPlanAuditorToFinish(jobTeam: Team, values: Record<string, string>): void {
    const planAuditorChat = findPlanAuditorToWaitFor(jobTeam, "PlanAuditor");
    if (planAuditorChat !== undefined) {
        console.log(`waiting for "${planAuditorChat.chatName}" to finish its work`);
        waitForIdleChat(planAuditorChat.pane, planAuditorChat.chatName, Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_WAIT_SECONDS"]));
    }
}

function getTeamLeaderSessionId(jobTeam: Team, teamLeader: TeamChat): string {
    const transcriptDirectory = buildTranscriptDirectory(`${homedir()}/.claude/projects`, jobTeam.workDirectory);
    const teamLeaderSessionId = findSessionIdOfChat(transcriptDirectory, teamLeader.chatName);
    if (teamLeaderSessionId === undefined)
        throw new Error(`no chat record found for "${teamLeader.chatName}" in ${transcriptDirectory}`);
    return teamLeaderSessionId;
}

function getIdleStateDirectories(jobTeam: Team): string[] {
    const projectRootResult = tmux_lib.run(["git", "-C", jobTeam.workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: true });
    return listIdleStateDirectories(jobTeam, projectRootResult.stdout.trim());
}

function getHandoffFileOfTeamLeader(jobTeam: Team, teamLeader: TeamChat, values: Record<string, string>): string {
    const teamLeaderSessionId = getTeamLeaderSessionId(jobTeam, teamLeader);
    const idleStateDirectories = getIdleStateDirectories(jobTeam);
    const chatIdleStateDirectory = idleStateDirectories[idleStateDirectories.length - 1];
    const expectedHandoffFilePath = buildHandoffFilePath(chatIdleStateDirectory, teamLeaderSessionId, new Date());
    writeHandoffPathMarker(getDispatcherDirectory(), teamLeaderSessionId, expectedHandoffFilePath);
    const handoffCommand = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_COMMAND"], { sessionId: teamLeaderSessionId, handoffPath: expectedHandoffFilePath });
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]);
    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_WAIT_SECONDS"]);
    const handoffFilePath = sendHandoffCommandAndWaitForFile(teamLeader.pane, teamLeader.chatName, handoffCommand, idleStateDirectories, teamLeaderSessionId, dialogWaitSeconds, handoffWaitSeconds);
    removeHandoffPathMarker(getDispatcherDirectory(), teamLeaderSessionId);
    return handoffFilePath;
}

function getJobTeamSessionId(jobTeamName: string): string {
    // kill-session reads a dot in the name as a pane separator, so kill by session id
    const sessionIdListResult = tmux_lib.run(["tmux", "list-sessions", "-F", "#{session_id} #{session_name}"], { capture_output: true, text: true, check: true });
    for (const sessionLine of sessionIdListResult.stdout.split("\n")) {
        const firstSpaceIndex = sessionLine.indexOf(" ");
        const listedSessionId = sessionLine.slice(0, firstSpaceIndex);
        const listedSessionName = sessionLine.slice(firstSpaceIndex + 1);
        if (listedSessionName === jobTeamName)
            return listedSessionId;
    }
    throw new Error(`team ${jobTeamName} has no tmux session to close`);
}

function closeJobTeamSession(jobTeamName: string): void {
    const jobTeamSessionId = getJobTeamSessionId(jobTeamName);
    tmux_lib.run(["tmux", "kill-session", "-t", jobTeamSessionId], { capture_output: true, text: true, check: true });
}

function printUncommittedFiles(workDirectory: string, statusOutput: string): void {
    const trimmedStatusOutput = statusOutput.trim();
    if (trimmedStatusOutput === "")
        console.log(`uncommitted files in ${workDirectory}: none`);
    if (trimmedStatusOutput !== "")
        console.log(`uncommitted files in ${workDirectory}:\n${statusOutput}`);
}

function main(): void {
    const jobName = getJobNameFromArguments();
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    const teamName = getTeamNameOfDirector(values);
    const jobTeamName = `${teamName} ${jobName}`;
    const jobTeam = readJobTeam(jobTeamName, teamName, values["CLAUDE_HOOKS_SESSION_STATE_DIR"]);
    const teamLeader = getTeamLeaderOfClosableJobTeam(jobTeam, jobTeamName);
    waitForPlanAuditorToFinish(jobTeam, values);
    const handoffFilePath = getHandoffFileOfTeamLeader(jobTeam, teamLeader, values);
    const statusResult = tmux_lib.run(["git", "-C", jobTeam.workDirectory, "status", "--short"], { capture_output: true, text: true, check: true });
    closeJobTeamSession(jobTeamName);
    console.log(`closed team "${jobTeamName}"`);
    console.log(`handoff file: ${handoffFilePath}`);
    printUncommittedFiles(jobTeam.workDirectory, statusResult.stdout);
}

if (import.meta.main) {
    main();
}
