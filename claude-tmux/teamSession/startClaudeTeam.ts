import { existsSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildChatName, buildDetachedSizeFlags, buildDirectorPaneCommand, parseTeamArguments } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { buildHandle, buildJobValueKey, buildPaneEnvironmentFlags } from "./teamText.ts";
import type { Team } from "./teamFile.ts";
import { sendTextToChat } from "../shared/chatSend.ts";
import { addSendMessageAllowRuleToProjectSettings, fillTemplate, getGitRootOfWorkDirectory } from "../shared/chatSwap.ts";
import { launchHelperChats } from "./teamStart.ts";
import { isTmuxSessionNameTaken } from "../individualSession/singleChat.ts";

function assertTeamIsNotRunning(teamName: string, teamFilePath: string): void {
    const teamFileExists = existsSync(teamFilePath);
    if (teamFileExists) {
        const isSessionNameTaken = isTmuxSessionNameTaken(teamName);
        if (isSessionNameTaken)
            throw new Error(`team ${teamName} already exists: ${teamFilePath}`);
    }
}

function buildDirectorStartPrompt(teamName: string, values: Record<string, string>): string {
    const readFindJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"];
    return fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_START_PROMPT"], {
        leadScript: `${import.meta.dirname}/leadJobDirectly.ts`,
        jobTeamScript: `${import.meta.dirname}/startJobTeam.ts`,
        closeTeamScript: `${import.meta.dirname}/closeJobTeam.ts`,
        maxTeams: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MAX_TEAMS"],
        readFindHandle: buildHandle(buildChatName(teamName, readFindJob, 1)),
    });
}

function writeTeamFileUnderLock(teamFilePath: string, team: Team): void {
    createTeamFileLock(teamFilePath);
    writeTeamFile(teamFilePath, team);
    removeTeamFileLock(teamFilePath);
}

function createDirectorSession(team: { name: string; model: string }, directorJob: string, directorChatName: string, teamFilePath: string, values: Record<string, string>): string {
    const directorStartPrompt = buildDirectorStartPrompt(team.name, values);

    // The old Director start text and the --parent path. startJobTeam.ts replaces them.

    const newTeamFile: Team = {
        teamName: team.name,
        workDirectory: process.cwd(),
        chats: [{ job: directorJob, chatNumber: 1, chatName: directorChatName, pane: "", model: team.model, status: "starting" }],
    };
    const directorPaneCommand = buildDirectorPaneCommand(directorChatName, team.model, directorStartPrompt);
    const newSessionCommand = ["tmux", "new-session", "-d", ...buildDetachedSizeFlags(values), "-P", "-F", "#{pane_id}", "-s", team.name, "-c", process.cwd(), ...buildPaneEnvironmentFlags(team.name, directorJob, directorChatName), directorPaneCommand];
    const newSessionResult = tmux_lib.run(newSessionCommand, { capture_output: true, text: true, check: true });
    const directorPane = newSessionResult.stdout.trim();
    newTeamFile.chats[0].pane = directorPane;
    writeTeamFileUnderLock(teamFilePath, newTeamFile);
    return directorPane;
}

function markDirectorChatActive(directorPane: string, directorChatName: string, directorJob: string, teamFilePath: string): void {
    console.log(`Starting ${directorChatName}. Waiting for the chat to be ready.`);
    const readinessCode = tmux_lib.tmux_waitForClaudeReadiness(directorPane);
    if (readinessCode !== 0)
        throw new Error(`${directorChatName} did not become ready in pane ${directorPane}`);
    createTeamFileLock(teamFilePath);
    const teamFile = readTeamFile(teamFilePath);
    findChatWithStatus(teamFile, directorJob, "starting")!.status = "active";
    writeTeamFile(teamFilePath, teamFile);
    removeTeamFileLock(teamFilePath);
}

function buildReadFindText(readFindJob: string, directorChatName: string, directorJob: string, values: Record<string, string>): string {
    const directorHandleLine = fillTemplate(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE"], { chatName: directorChatName, role: directorJob });
    const handleSection = `${values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LIST_HEADER"]}\n${directorHandleLine}`;
    return [values[buildJobValueKey(readFindJob, "PROMPT")], handleSection].join("\n\n");
}

function sendRoleTextToReadFindChat(teamFilePath: string, directorChatName: string, directorJob: string, values: Record<string, string>): void {
    const readFindJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_READ_FIND_JOB"];
    const teamWithHelpers = readTeamFile(teamFilePath);
    const readFindChat = findChatWithStatus(teamWithHelpers, readFindJob, "active");
    if (readFindChat === undefined)
        throw new Error(`job ${readFindJob} has no active chat`);
    const readFindText = buildReadFindText(readFindJob, directorChatName, directorJob, values);
    sendTextToChat(readFindChat.pane, readFindChat.chatName, readFindText, Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]));
    createTeamFileLock(teamFilePath);
    const teamWithRoleTextSent = readTeamFile(teamFilePath);
    findChatWithStatus(teamWithRoleTextSent, readFindJob, "active")!.needsRoleText = false;
    writeTeamFile(teamFilePath, teamWithRoleTextSent);
    removeTeamFileLock(teamFilePath);
}

function attachToDirectorPaneWhenInteractive(directorPane: string): void {
    if (process.stdout.isTTY) {
        const isInsideTmux = process.env.TMUX !== undefined;
        if (isInsideTmux) {
            const switchResult = tmux_lib.run(["tmux", "switch-client", "-t", directorPane], { check: false });
            process.exit(switchResult.returncode);
        }
        const attachResult = tmux_lib.run(["tmux", "attach-session", "-t", directorPane], { check: false });
        process.exit(attachResult.returncode);
    }
}

export function main(): void {
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
    const team = parseTeamArguments(process.argv.slice(2), values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_MODEL"]);
    // the same start check as claude-tmux --name: it throws outside a git repository
    const projectRoot = getGitRootOfWorkDirectory(process.cwd());
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    const directorChatName = buildChatName(team.name, directorJob, 1);
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], team.name);
    assertTeamIsNotRunning(team.name, teamFilePath);
    addSendMessageAllowRuleToProjectSettings(projectRoot);
    const directorPane = createDirectorSession(team, directorJob, directorChatName, teamFilePath, values);
    launchHelperChats(teamFilePath, directorPane, values);
    markDirectorChatActive(directorPane, directorChatName, directorJob, teamFilePath);
    sendRoleTextToReadFindChat(teamFilePath, directorChatName, directorJob, values);
    attachToDirectorPaneWhenInteractive(directorPane);
}

if (import.meta.main) {
    main();
}
