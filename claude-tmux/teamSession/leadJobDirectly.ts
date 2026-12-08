import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import type { Team } from "./teamFile.ts";
import { markDirectorAsTeamLeader } from "./teamChats.ts";
import { buildHandleList, buildJobValueKey, buildMessageWithRoleText } from "./teamText.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { sendTextToChat } from "../shared/chatSend.ts";

function getTeamNameOfDirector(values: Record<string, string>): string {
    const teamName = process.env.CLAUDE_TMUX_TEAM_NAME;
    const ownJob = process.env.CLAUDE_TMUX_TEAM_JOB;
    if (teamName === undefined)
        throw new Error("leadJobDirectly.ts must run inside a claude-tmux team chat");
    if (ownJob === undefined)
        throw new Error("leadJobDirectly.ts must run inside a claude-tmux team chat");
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    if (ownJob !== directorJob)
        throw new Error("only the Director can run leadJobDirectly.ts");
    return teamName;
}

function getJobTextFromArguments(): string {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 1)
        throw new Error('usage: leadJobDirectly.ts "JOB-TEXT"');
    return scriptArguments[0];
}

function markDirectorAsTeamLeaderInFile(teamFilePath: string, directorJob: string): Team {
    markDirectorAsTeamLeader(readTeamFile(teamFilePath), directorJob);
    createTeamFileLock(teamFilePath);
    const team = readTeamFile(teamFilePath);
    markDirectorAsTeamLeader(team, directorJob);
    writeTeamFile(teamFilePath, team);
    removeTeamFileLock(teamFilePath);
    return team;
}

function markRoleTextSentInFile(teamFilePath: string, job: string): void {
    createTeamFileLock(teamFilePath);
    const teamWithRoleTextSent = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithRoleTextSent, job, "active")!.needsRoleText = false;
    writeTeamFile(teamFilePath, teamWithRoleTextSent);
    removeTeamFileLock(teamFilePath);
}

function sendRoleTextToHelperChats(team: Team, teamFilePath: string, values: Record<string, string>, helperMessage: string): void {
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]);
    for (const job of values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",")) {
        const helperChat = findChatWithStatus(team, job, "active");
        if (helperChat === undefined)
            throw new Error(`job ${job} has no active chat`);
        const helperText = buildMessageWithRoleText(helperChat, values[buildJobValueKey(job, "PROMPT")], helperMessage);
        sendTextToChat(helperChat.pane, helperChat.chatName, helperText, dialogWaitSeconds);
        markRoleTextSentInFile(teamFilePath, job);
    }
}

function sendTeamLeaderPromptToDirector(team: Team, values: Record<string, string>, jobSection: string, handleSection: string): void {
    const directorChat = findChatWithStatus(team, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"], "active")!;
    const teamLeaderPrompt = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_PROMPT"], {
        maxRounds: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_REVIEW_ROUNDS"],
        userQuestionRule: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_QUESTION_RULE_MODE_1"],
    });
    const dialogWaitSeconds = Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]);
    sendTextToChat(directorChat.pane, directorChat.chatName, [teamLeaderPrompt, jobSection, handleSection].join("\n\n"), dialogWaitSeconds);
}

function main(): void {
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    const teamName = getTeamNameOfDirector(values);
    const jobText = getJobTextFromArguments();
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], teamName);
    const team = markDirectorAsTeamLeaderInFile(teamFilePath, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"]);
    const jobSection = `${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOB_HEADER"]}\n${jobText}`;
    const handleSection = `${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LIST_HEADER"]}\n${buildHandleList(team, values)}`;
    sendRoleTextToHelperChats(team, teamFilePath, values, [jobSection, handleSection].join("\n\n"));
    sendTeamLeaderPromptToDirector(team, values, jobSection, handleSection);
    console.log("The five helper chats and the TeamLeader role text have their job.");
}

if (import.meta.main) {
    main();
}
