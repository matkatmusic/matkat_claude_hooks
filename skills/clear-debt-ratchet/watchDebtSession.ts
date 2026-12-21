import { join } from "node:path";
import { closeTmuxSession, isTmuxSessionOpen } from "./debtTmux.ts";
import { findNewestRunFile, readWalkEnd, type WalkEnd } from "./debtRunFiles.ts";

function getCompleteExitBlock(): string {
    return "B_EXIT_COMPLETE";
}

export interface WatchOptions {
    pollMilliseconds: number;
    socketPath?: string;
}

function readNewestWalkEnd(gitRoot: string, watchStartMilliseconds: number): WalkEnd | undefined {
    const runFolder = join(gitRoot, ".claude_hooks", "diagramWalker");
    const newestRunPath = findNewestRunFile(runFolder, watchStartMilliseconds);
    if (newestRunPath === undefined)
        return undefined;
    return readWalkEnd(newestRunPath);
}

// A walk that ended at any other block leaves the session open for the user.
export async function waitForDebtWalkEnd(sessionName: string, gitRoot: string, options: WatchOptions): Promise<void> {
    const watchStartMilliseconds = Date.now();
    while (isTmuxSessionOpen(options.socketPath, sessionName)) {
        const walkEnd = readNewestWalkEnd(gitRoot, watchStartMilliseconds);
        const hasWalkEnded = walkEnd !== undefined && walkEnd.isEnded;
        if (hasWalkEnded) {
            if (walkEnd.currentBlock === getCompleteExitBlock())
                closeTmuxSession(options.socketPath, sessionName);
            return;
        }
        await Bun.sleep(options.pollMilliseconds);
    }
}

async function main(): Promise<void> {
    const [sessionName, gitRoot] = process.argv.slice(2);
    if (sessionName === undefined || gitRoot === undefined)
        throw new Error("Usage: bun watchDebtSession.ts <session name> <git root>");
    await waitForDebtWalkEnd(sessionName, gitRoot, { pollMilliseconds: 2000 });
}

if (import.meta.main)
    main();
