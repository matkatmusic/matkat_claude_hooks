import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamFilePath, findChatWithStatus, readTeamFile } from "./teamFile.ts";
import { findDirectorChatOfJobTeam, findTeamLeader } from "./teamChats.ts";
import { buildHandle, buildHandleList, buildJobValueKey } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { waitForChatReady } from "../shared/chatPane.ts";
import { createNewChatPane, markLeavingChatSessionId, markNewChatActive, fetchHandoffFile, addReplacementChatReservation,sendLeavingNotice, writeNewChatPane } from "./swapChatSteps.ts";
import type { SwapArguments, SwapRequest } from "./swapChatSteps.ts";

function readSwapArguments(): SwapArguments {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 4)
        throw new Error("usage: swapChat.ts <teamName> <job> <oldChatName> <oldSessionId>");
    const [teamName, job, oldChatName, oldSessionId] = scriptArguments;
    return { teamName, job, oldChatName, oldSessionId };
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
        logPath: `${getDispatcherDirectory()}/claude-tmux-team-swap.log`,
    });
}

function buildStartingText(request: SwapRequest, handoffFilePath: string): string {
    const { team, job, directorJob, values } = request;
    // The old send instructions and Director text. The handle list and the new role texts replace them.
    const directorChatOfJobTeam = findDirectorChatOfSwappedJobTeam(request);
    const startingTextParts = [buildRolePrompt(request, directorChatOfJobTeam)];
    const teamLeader = findTeamLeader(team);
    if (teamLeader !== undefined)
        startingTextParts.push(`${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LIST_HEADER"]}\n${buildHandleList(team, values, directorChatOfJobTeam)}`);
    if (team.worktreeText !== undefined) {
        if (job !== directorJob)
            startingTextParts.push(team.worktreeText);
    }
    startingTextParts.push(buildTakeoverPrompt(request, handoffFilePath));
    return startingTextParts.join("\n\n");
}

function main(): void {
    const swapArguments = readSwapArguments();
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    const request = addReplacementChatReservation(swapArguments, values);
    const handoffFilePath = fetchHandoffFile(request);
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
