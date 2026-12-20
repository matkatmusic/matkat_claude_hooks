// The swap adds the active diagram walks of the old chat to its handoff file.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { listActiveWalksOfRunFiles, listActiveWalks, type ActiveWalk } from "../../diagramWalker/walkState.ts";
import { listRegisteredRunFiles, readSessionStateDirectory } from "../../diagramWalker/walkRunFileList.ts";

function listNewWalks(foundWalks: ActiveWalk[], walksToCheck: ActiveWalk[]): ActiveWalk[] {
    const foundRunFilePaths = new Set<string>();
    for (const foundWalk of foundWalks)
        foundRunFilePaths.add(foundWalk.runFilePath);
    const newWalks: ActiveWalk[] = [];
    for (const walk of walksToCheck) {
        if (!foundRunFilePaths.has(walk.runFilePath))
            newWalks.push(walk);
    }
    return newWalks;
}

// The root of an .idleState folder is the folder that holds it. The run file list of the session finds a walk in any other repo.
export function addActiveWalksToHandoffFile(handoffFilePath: string, idleStateDirectories: string[], sessionId: string, sessionStateDirectory: string = readSessionStateDirectory()): void {
    const handoff = JSON.parse(readFileSync(handoffFilePath, "utf8"));
    const activeWalks: ActiveWalk[] = [];
    for (const idleStateDirectory of idleStateDirectories)
        activeWalks.push(...listActiveWalks(dirname(idleStateDirectory), sessionId));
    const listedWalks = listActiveWalksOfRunFiles(listRegisteredRunFiles(sessionId, sessionStateDirectory), sessionId);
    activeWalks.push(...listNewWalks(activeWalks, listedWalks));
    handoff.activeWalks = activeWalks;
    writeFileSync(handoffFilePath, JSON.stringify(handoff, null, 2));
}
