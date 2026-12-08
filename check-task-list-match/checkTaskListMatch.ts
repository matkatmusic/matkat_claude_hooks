#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

// PreToolUse hook (TaskCreate|TaskUpdate): deny when this chat's task list is not the project's shared task list.

function readTaskListIdFromSettings(settingsFile: string): string | undefined {
    const settingsFileExists = existsSync(settingsFile);
    if (!settingsFileExists)
        return undefined;
    const settings = JSON.parse(readFileSync(settingsFile, "utf8"));
    return settings.env?.CLAUDE_CODE_TASK_LIST_ID;
}

function readTaskListIdFromFolder(folder: string): string | undefined {
    const localTaskListId = readTaskListIdFromSettings(`${folder}/.claude/settings.local.json`);
    if (localTaskListId)
        return localTaskListId;
    return readTaskListIdFromSettings(`${folder}/.claude/settings.json`);
}

// Start at the main repo, then walk up: worktrees and nested repos lack their own settings.
function getProjectTaskListId(cwd: string): string | undefined {
    const gitCommonFolder = execFileSync("git", ["-C", cwd, "rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
    let folder = dirname(gitCommonFolder);
    while (true) {
        const folderTaskListId = readTaskListIdFromFolder(folder);
        if (folderTaskListId)
            return folderTaskListId;
        const parentFolder = dirname(folder);
        if (parentFolder === folder)
            return undefined;
        folder = parentFolder;
    }
}

function printDenial(projectTaskListId: string, sessionTaskListId: string | undefined): void {
    const sessionDescription = sessionTaskListId ? `the task list "${sessionTaskListId}"` : "no shared task list";
    console.log(
        JSON.stringify({
            hookSpecificOutput: {
                hookEventName: "PreToolUse",
                permissionDecision: "deny",
                permissionDecisionReason: `This chat uses ${sessionDescription}. The project uses the shared task list "${projectTaskListId}". Do not make or change tasks in this chat. Tell the user to restart this chat with CLAUDE_CODE_TASK_LIST_ID set to "${projectTaskListId}".`,
            },
        }),
    );
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const projectTaskListId = getProjectTaskListId(input.cwd);
    if (projectTaskListId) {
        const sessionTaskListId = process.env.CLAUDE_CODE_TASK_LIST_ID;
        if (sessionTaskListId !== projectTaskListId)
            printDenial(projectTaskListId, sessionTaskListId);
    }
}

if (import.meta.main) {
    main();
}
