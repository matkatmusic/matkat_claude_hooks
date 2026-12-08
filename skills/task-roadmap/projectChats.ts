import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function isChatInProject(chatFolder: string, projectFolders: string[]): boolean {
    for (const projectFolder of projectFolders) {
        const isSameFolder = chatFolder === projectFolder;
        if (isSameFolder)
            return true;
        const isInsideFolder = chatFolder.startsWith(projectFolder + "/");
        if (isInsideFolder)
            return true;
    }
    return false;
}

function readSessions(sessionsFolder: string): { name?: string; cwd: string }[] {
    const sessions: { name?: string; cwd: string }[] = [];
    for (const fileName of readdirSync(sessionsFolder)) {
        const isSessionFile = fileName.endsWith(".json");
        if (isSessionFile)
            sessions.push(JSON.parse(readFileSync(join(sessionsFolder, fileName), "utf8")));
    }
    return sessions;
}

export function listPeerChatNames(sessionsFolder: string, projectFolders: string[]): string[] {
    const chatNames: string[] = [];
    for (const session of readSessions(sessionsFolder)) {
        if (!session.name)
            continue;
        const isInProject = isChatInProject(session.cwd, projectFolders);
        if (isInProject)
            chatNames.push(session.name);
    }
    return chatNames;
}

function computeProjectFolderName(folder: string): string {
    return folder.replace(/[^a-zA-Z0-9]/g, "-");
}

export function listTranscriptFolders(projectsFolder: string, projectFolders: string[]): string[] {
    const transcriptFolders: string[] = [];
    for (const folderName of readdirSync(projectsFolder)) {
        for (const projectFolder of projectFolders) {
            const isProjectTranscript = folderName.startsWith(computeProjectFolderName(projectFolder));
            if (!isProjectTranscript)
                continue;
            transcriptFolders.push(join(projectsFolder, folderName));
            break;
        }
    }
    return transcriptFolders;
}
