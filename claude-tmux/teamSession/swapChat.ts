import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildDirectorPaneCommand } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, lockTeamFile, readTeamFile, unlockTeamFile, writeTeamFile } from "./teamFile.ts";
import { addReplacementChat, findDirectorChatOfJobTeam, findTeamLeader } from "./teamChats.ts";
import { listIdleStateDirectories } from "./teamFolders.ts";
import { buildHandle, buildHandleList, buildJobValueKey, buildPaneEnvironmentFlags, getReplacementChatModel } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { buildHandoffFilePath, fillTemplate, removeHandoffPathMarker, sendHandoffCommandAndWaitForFile, sendTextToChat, startChatInNewWindow, writeHandoffDoneMarker, writeHandoffPathMarker } from "../shared/chatSwap.ts";
import { waitForChatReady } from "../shared/chatPane.ts";

function main(): void {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 4)
        throw new Error("usage: swapChat.ts <teamName> <job> <oldChatName> <oldSessionId>");
    const [teamName, job, oldChatName, oldSessionId] = scriptArguments;

    const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], teamName);
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]);

    lockTeamFile(teamFilePath);
    const team = readTeamFile(teamFilePath);
    const { oldChat, newChat } = addReplacementChat(team, job);
    if (oldChat.chatName !== oldChatName) {
        unlockTeamFile(teamFilePath);
        throw new Error(`the chat "${oldChatName}" is already replaced by "${oldChat.chatName}"`);
    }
    newChat.model = getReplacementChatModel(oldChat, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"], values);
    writeTeamFile(teamFilePath, team);
    unlockTeamFile(teamFilePath);

    const projectRootResult = tmux_lib.run(["git", "-C", team.workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: true });
    const idleStateDirectories = listIdleStateDirectories(team, projectRootResult.stdout.trim());
    const chatIdleStateDirectory = idleStateDirectories[idleStateDirectories.length - 1];
    const expectedHandoffFilePath = buildHandoffFilePath(chatIdleStateDirectory, oldSessionId, new Date());
    writeHandoffPathMarker(DISPATCHER_DIR, oldSessionId, expectedHandoffFilePath);
    const handoffCommand = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_COMMAND"], { sessionId: oldSessionId, handoffPath: expectedHandoffFilePath });

    const handoffWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDOFF_WAIT_SECONDS"]);
    const handoffFilePath = sendHandoffCommandAndWaitForFile(oldChat.pane, oldChatName, handoffCommand, idleStateDirectories, oldSessionId, dialogWaitSeconds, handoffWaitSeconds);
    removeHandoffPathMarker(DISPATCHER_DIR, oldSessionId);

    writeHandoffDoneMarker(DISPATCHER_DIR, oldSessionId);
    lockTeamFile(teamFilePath);
    const teamWithSessionId = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithSessionId, job, "leaving")!.sessionId = oldSessionId;
    writeTeamFile(teamFilePath, teamWithSessionId);
    unlockTeamFile(teamFilePath);

    // The old send instructions and Director text. The handle list and the new role texts replace them.
    const teamLeaderJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"];
    const teamLeader = findTeamLeader(team);
    const parentTeam: Team | undefined = team.parentTeam === undefined ? undefined : readTeamFile(buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], team.parentTeam));
    const directorChatOfJobTeam = findDirectorChatOfJobTeam(team, parentTeam, teamLeaderJob, directorJob, job);

    let rolePrompt = "";
    if (oldChat.isTeamLeader === true) {
        let userQuestionRule = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_QUESTION_RULE_MODE_1"];
        if (directorChatOfJobTeam !== undefined)
            userQuestionRule = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_QUESTION_RULE_MODE_2"], { directorHandle: buildHandle(directorChatOfJobTeam.chatName) });
        rolePrompt = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_PROMPT"], { maxRounds: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_REVIEW_ROUNDS"], userQuestionRule });
    }
    else if (job === directorJob) {
        const readFindJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"];
        const readFindChat = findChatWithStatus(team, readFindJob, "active");
        if (readFindChat === undefined)
            throw new Error(`job ${readFindJob} has no active chat`);
        rolePrompt = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT"], {
            leadScript: `${import.meta.dirname}/leadJobDirectly.ts`,
            jobTeamScript: `${import.meta.dirname}/startJobTeam.ts`,
            closeTeamScript: `${import.meta.dirname}/closeJobTeam.ts`,
            maxTeams: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_TEAMS"],
            readFindHandle: buildHandle(readFindChat.chatName),
        });
    }
    else {
        rolePrompt = values[buildJobValueKey(job, "PROMPT")];
    }
    const startingTextParts = [rolePrompt];
    if (teamLeader !== undefined)
        startingTextParts.push(`${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LIST_HEADER"]}\n${buildHandleList(team, values, directorChatOfJobTeam)}`);
    if (team.worktreeText !== undefined) {
        if (job !== directorJob)
            startingTextParts.push(team.worktreeText);
    }
    const takeoverPrompt = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TAKEOVER_PROMPT"], {
        oldHandle: buildHandle(oldChatName),
        handoffPath: handoffFilePath,
        closeScript: `${import.meta.dirname}/closeChat.ts`,
        job,
        logPath: `${DISPATCHER_DIR}/claude-tmux-team-swap.log`,
    });
    startingTextParts.push(takeoverPrompt);
    const startingText = startingTextParts.join("\n\n");
    let newChatDirectory = team.workDirectory;
    if (team.worktreePath !== undefined) {
        if (job !== directorJob)
            newChatDirectory = team.worktreePath;
    }
    const newPane = startChatInNewWindow(oldChat.pane, newChatDirectory, buildPaneEnvironmentFlags(teamName, job, newChat.chatName), buildDirectorPaneCommand(newChat.chatName, newChat.model, startingText));

    lockTeamFile(teamFilePath);
    const teamWithPane = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithPane, job, "starting")!.pane = newPane;
    writeTeamFile(teamFilePath, teamWithPane);
    unlockTeamFile(teamFilePath);

    waitForChatReady(newPane, newChat.chatName);

    lockTeamFile(teamFilePath);
    const teamToActivate = readTeamFile(teamFilePath);
    findChatWithStatus(teamToActivate, job, "starting")!.status = "active";
    writeTeamFile(teamFilePath, teamToActivate);
    unlockTeamFile(teamFilePath);

    const leavingNotice = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_LEAVING_NOTICE"], { newHandle: buildHandle(newChat.chatName) });
    sendTextToChat(oldChat.pane, oldChatName, leavingNotice, dialogWaitSeconds);

    // closeChat.ts sends the replaced notice now, before it ends the old chat.

    console.log(`swapped "${oldChatName}" for "${newChat.chatName}"`);
}

if (import.meta.main) {
    main();
}
