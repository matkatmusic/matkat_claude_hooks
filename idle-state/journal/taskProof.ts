import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isGitRepository } from "./commitProof.ts";
import { findMainProjectFolder, readGitOutput } from "./mainProjectFolder.ts";

function readSettingsTaskListId(folder: string): string | undefined {
    const settingsPath = join(folder, ".claude", "settings.json");
    const hasSettings = existsSync(settingsPath);
    if (!hasSettings)
        return undefined;
    const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
    return settings.env?.CLAUDE_CODE_TASK_LIST_ID;
}

function readSuperprojectTaskListId(mainFolder: string): string | undefined {
    // empty when the folder is not a submodule
    const superproject = readGitOutput(mainFolder, ["rev-parse", "--show-superproject-working-tree"]).trim();
    if (superproject === "")
        return undefined;
    return readSettingsTaskListId(superproject);
}

// Claude Code names the task list of a chat by the session id when the project sets no list.
function findTaskListId(projectRoot: string, sessionId: string): string {
    const mainFolder = findMainProjectFolder(projectRoot);
    const projectListId = readSettingsTaskListId(mainFolder);
    if (projectListId !== undefined)
        return projectListId;
    const isRepository = isGitRepository(mainFolder);
    if (!isRepository)
        return sessionId;
    const superprojectListId = readSuperprojectTaskListId(mainFolder);
    if (superprojectListId === undefined)
        return sessionId;
    return superprojectListId;
}

function findConfigFolder(): string {
    const configFolder = process.env.CLAUDE_CONFIG_DIR;
    if (configFolder)
        return configFolder;
    return join(homedir(), ".claude");
}

export function findTaskProblem(proof: string, projectRoot: string, sessionId: string): string | undefined {
    const taskNumber = Number(proof.match(/\d+/)![0]);
    const taskListId = findTaskListId(projectRoot, sessionId);
    const taskPath = join(findConfigFolder(), "tasks", taskListId, `${taskNumber}.json`);
    const hasTask = existsSync(taskPath);
    if (hasTask)
        return undefined;
    return `task ${taskNumber} is not in the task list "${taskListId}" (a deleted task is not there)`;
}
