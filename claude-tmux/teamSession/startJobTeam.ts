import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamFilePath, readTeamFile } from "./teamFile.ts";
import { findDirectorChat, listLiveSessionNamesBelowTeamLimit } from "./startJobTeamPlan.ts";
import { launchJobTeam } from "./startJobTeamLaunch.ts";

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

function main(): void {
    const { teamName, ownJob } = readTeamEnvironment();
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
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
