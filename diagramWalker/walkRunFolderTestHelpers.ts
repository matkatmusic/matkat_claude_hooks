// test-helpers Starts a walk with bun --cwd and runs the printed commands from another folder.
import { spawnSync } from "node:child_process";
import { readFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { getWalkerStateDirectory } from "./walkDiagramTestHelpers.ts";

interface ProgramRun {
    status: number | null;
    stdout: string;
    stderr: string;
}

const NEXT_COMMAND_PREFIX = "next command: ";

function createWalkerEnvironment(sessionId: string): NodeJS.ProcessEnv {
    return { ...process.env, CLAUDE_CODE_SESSION_ID: sessionId, CLAUDE_HOOKS_SESSION_STATE_DIR: getWalkerStateDirectory() };
}

// The walker prints a short text and the path of the stop file: the stdout of the run becomes the full stop text of the file.
function replaceStdoutWithStopFileText(run: ProgramRun): ProgramRun {
    const stopFileMatch = run.stdout.match(/^file: (.+)$/m);
    if (stopFileMatch === null)
        return run;
    return { ...run, stdout: readFileSync(stopFileMatch[1], "utf8") };
}

export function executeWalkerWithCwd(repoFolder: string, walkerArguments: string[], startFolder: string, sessionId: string = "test-session"): ProgramRun {
    const walkerPath = join(import.meta.dirname, "walkDiagram.ts");
    const run = spawnSync("bun", [`--cwd=${repoFolder}`, walkerPath, ...walkerArguments], { cwd: startFolder, encoding: "utf8", env: createWalkerEnvironment(sessionId) });
    // return { status: run.status, stdout: run.stdout, stderr: run.stderr };
    return replaceStdoutWithStopFileText({ status: run.status, stdout: run.stdout, stderr: run.stderr });
}

export function readNextCommandLine(stdout: string): string {
    for (const line of stdout.split("\n")) {
        if (line.startsWith(NEXT_COMMAND_PREFIX))
            return line.slice(NEXT_COMMAND_PREFIX.length);
    }
    throw new Error(`The walker printed no next command:\n${stdout}`);
}

export function executeShellCommand(commandLine: string, startFolder: string, sessionId: string = "test-session"): ProgramRun {
    const run = spawnSync("sh", ["-c", commandLine], { cwd: startFolder, encoding: "utf8", env: createWalkerEnvironment(sessionId) });
    // return { status: run.status, stdout: run.stdout, stderr: run.stderr };
    return replaceStdoutWithStopFileText({ status: run.status, stdout: run.stdout, stderr: run.stderr });
}

// The new folder name has a space in it. The git repository moves with the folder.
export function renameFolderWithSpace(folder: string): string {
    const spacedFolder = `${folder} with space`;
    renameSync(folder, spacedFolder);
    return spacedFolder;
}
