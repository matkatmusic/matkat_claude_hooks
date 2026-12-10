import { readdirSync, readFileSync, statSync } from "node:fs";
import type { Team } from "./teamFile.ts";

export function listIdleStateDirectories(team: Team, projectRoot: string): string[] {
    const projectIdleStateDirectory = `${projectRoot}/.idleState`;
    const idleStateDirectories = [projectIdleStateDirectory];
    if (team.worktreePath !== undefined) {
        const worktreeIdleStateDirectory = `${team.worktreePath}/.idleState`;
        if (worktreeIdleStateDirectory !== projectIdleStateDirectory)
            idleStateDirectories.push(worktreeIdleStateDirectory);
    }
    return idleStateDirectories;
}

export function buildTranscriptDirectory(projectsDirectory: string, workDirectory: string): string {
    const directoryName = workDirectory.replace(/[^a-zA-Z0-9]/g, "-");
    return `${projectsDirectory}/${directoryName}`;
}

function listFileNamesWithChatName(transcriptDirectory: string, chatName: string): string[] {
    const textToFind = `"customTitle":${JSON.stringify(chatName)}`;
    const matchingFileNames: string[] = [];
    for (const fileName of readdirSync(transcriptDirectory)) {
        const isTranscriptFile = fileName.endsWith(".jsonl");
        if (isTranscriptFile) {
            const fileText = readFileSync(`${transcriptDirectory}/${fileName}`, "utf8");
            const fileIsMatch = fileText.includes(textToFind);
            if (fileIsMatch)
                matchingFileNames.push(fileName);
        }
    }
    return matchingFileNames;
}

export function findSessionIdOfChat(transcriptDirectory: string, chatName: string): string | undefined {
    const matchingFileNames = listFileNamesWithChatName(transcriptDirectory, chatName);
    let newestFileName: string | undefined = undefined;
    let newestModifiedMilliseconds = -1;
    for (const fileName of matchingFileNames) {
        const modifiedMilliseconds = statSync(`${transcriptDirectory}/${fileName}`).mtimeMs;
        if (modifiedMilliseconds > newestModifiedMilliseconds) {
            newestFileName = fileName;
            newestModifiedMilliseconds = modifiedMilliseconds;
        }
    }
    if (newestFileName === undefined)
        return undefined;
    return newestFileName.slice(0, -".jsonl".length);
}
