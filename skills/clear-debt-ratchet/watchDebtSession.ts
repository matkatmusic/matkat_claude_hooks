import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findProjectRoot } from "../../diagramWalker/findProjectRoot.ts";
import { closeTmuxSession, isTmuxSessionOpen } from "./debtTmux.ts";
import { findNewestRunFile, readWalkEnd, type WalkEnd } from "./debtRunFiles.ts";

function getCompleteExitBlock(): string {
    return "B_EXIT_COMPLETE";
}

export interface WatchOptions {
    pollMilliseconds: number;
    socketPath?: string;
}

function getStopFileWaitMilliseconds(): number {
    return 3000;
}

// The walker writes run files to the project root: the super repo of a submodule.
function findNewestWalkRunPath(gitRoot: string, watchStartMilliseconds: number): string | undefined {
    const runFolder = join(findProjectRoot(gitRoot), ".claude_hooks", "diagramWalker");
    return findNewestRunFile(runFolder, watchStartMilliseconds);
}

export function readNewestWalkEnd(gitRoot: string, watchStartMilliseconds: number): WalkEnd | undefined {
    const newestRunPath = findNewestWalkRunPath(gitRoot, watchStartMilliseconds);
    if (newestRunPath === undefined)
        return undefined;
    return readWalkEnd(newestRunPath);
}

// undefined: the stop file of this end is not written yet.
function readResultText(runPath: string, stopPath: string): string | undefined {
    if (!existsSync(stopPath))
        return undefined;
    const isStopFileOlderThanRunFile = statSync(stopPath).mtimeMs < statSync(runPath).mtimeMs;
    if (isStopFileOlderThanRunFile)
        return undefined;
    return readFileSync(stopPath, "utf8").match(/^result: ([\s\S]*)/m)?.[1].trimEnd();
}

// The walker writes the stop file after the run file.
async function waitForResultText(runPath: string, pollMilliseconds: number): Promise<string> {
    const stopPath = runPath.replace(/-run\.json$/, "-stop.md");
    const deadline = Date.now() + getStopFileWaitMilliseconds();
    while (Date.now() < deadline) {
        const resultText = readResultText(runPath, stopPath);
        if (resultText !== undefined)
            return resultText;
        await Bun.sleep(pollMilliseconds);
    }
    throw new Error(`The walker wrote no stop file: ${stopPath}`);
}

// A walk that ended at any other block leaves the session open for the user.
async function reportWalkEnd(sessionName: string, runPath: string, walkEnd: WalkEnd, options: WatchOptions): Promise<void> {
    const resultText = await waitForResultText(runPath, options.pollMilliseconds);
    console.log(`Walk ${sessionName} ended: ${resultText}`);
    if (walkEnd.currentBlock !== getCompleteExitBlock())
        return console.log(`The session ${sessionName} stays open. To see it, run: tmux attach -t ${sessionName}`);
    // the walk can close its own session first
    if (isTmuxSessionOpen(options.socketPath, sessionName))
        closeTmuxSession(options.socketPath, sessionName);
    console.log(`The session ${sessionName} is closed.`);
}

export async function waitForDebtWalkEnd(sessionName: string, gitRoot: string, options: WatchOptions): Promise<void> {
    const watchStartMilliseconds = Date.now();
    // the run file is read before the session check: the walk can close the session as it ends
    while (true) {
        const runPath = findNewestWalkRunPath(gitRoot, watchStartMilliseconds);
        if (runPath !== undefined) {
            const walkEnd = readWalkEnd(runPath);
            if (walkEnd.isEnded)
                return reportWalkEnd(sessionName, runPath, walkEnd, options);
        }
        const isSessionOpen = isTmuxSessionOpen(options.socketPath, sessionName);
        if (!isSessionOpen)
            return;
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
