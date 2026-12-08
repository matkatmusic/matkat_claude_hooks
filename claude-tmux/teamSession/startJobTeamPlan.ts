import { readdirSync } from "node:fs";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildChatName } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, readTeamFile } from "./teamFile.ts";
import { countLiveJobTeams, findTeamLeader } from "./teamChats.ts";
import { buildJobValueKey } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { addJobWorktree } from "./teamWorktree.ts";

export interface JobRequest {
    values: Record<string, string>;
    stateDirectory: string;
    teamFilePath: string;
    team: Team;
    directorChat: TeamChat;
    jobName: string;
    jobText: string;
}

export interface JobTeamLaunch extends JobRequest {
    isFirstJob: boolean;
    jobTeamName: string;
    jobTeamFilePath: string;
    worktreePath: string;
    branch: string;
    worktreeSection: string;
    teamLeaderChat: TeamChat;
}

export function findDirectorChat(team: Team, values: Record<string, string>): TeamChat {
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

export function listLiveSessionNamesBelowTeamLimit(team: Team, stateDirectory: string, values: Record<string, string>): string[] {
    const childTeams = listChildTeams(stateDirectory, team);
    const sessionListResult = tmux_lib.run(["tmux", "list-sessions", "-F", "#{session_name}"], { capture_output: true, text: true, check: true });
    const liveSessionNames = sessionListResult.stdout.split("\n");
    const maxTeams = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_TEAMS"]);
    const liveJobTeamCount = countLiveJobTeams(team, childTeams, liveSessionNames);
    if (liveJobTeamCount >= maxTeams)
        throw new Error(`the limit of ${maxTeams} teams is reached`);
    return liveSessionNames;
}

export function getJobTeamName(team: Team, jobName: string, isFirstJob: boolean, liveSessionNames: string[]): string {
    const jobTeamName = isFirstJob ? team.teamName : `${team.teamName} ${jobName}`;
    if (!isFirstJob) {
        const jobTeamSessionIsLive = liveSessionNames.includes(jobTeamName);
        if (jobTeamSessionIsLive)
            throw new Error(`team ${jobTeamName} already exists`);
    }
    return jobTeamName;
}

export function buildTeamLeaderChat(jobTeamName: string, values: Record<string, string>): TeamChat {
    const teamLeaderJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"];
    const teamLeaderChatName = buildChatName(jobTeamName, teamLeaderJob, 1);
    return { job: teamLeaderJob, chatNumber: 1, chatName: teamLeaderChatName, pane: "", model: values[buildJobValueKey(teamLeaderJob, "MODEL")], status: "starting", needsRoleText: true, isTeamLeader: true };
}

export function buildJobTeamLaunch(request: JobRequest, liveSessionNames: string[]): JobTeamLaunch {
    const { values, stateDirectory, team, jobName } = request;
    const isFirstJob = findTeamLeader(team) === undefined;
    const jobTeamName = getJobTeamName(team, jobName, isFirstJob, liveSessionNames);
    const { worktreePath, branch, baseBranch } = addJobWorktree(team.workDirectory, team.teamName, jobName);
    const worktreeSection = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WORKTREE_TEXT"], { worktreePath, branch, baseBranch });
    const jobTeamFilePath = buildTeamFilePath(stateDirectory, jobTeamName);
    const teamLeaderChat = buildTeamLeaderChat(jobTeamName, values);
    return { ...request, isFirstJob, jobTeamName, jobTeamFilePath, worktreePath, branch, worktreeSection, teamLeaderChat };
}
