import { spawnSync, type SpawnSyncReturns } from "node:child_process";

// With a socket path tmux reaches only the server of that socket: tests use it to stay away from the user's server.
export function executeDebtTmux(socketPath: string | undefined, tmuxArguments: string[]): SpawnSyncReturns<string> {
    const socketArguments = socketPath === undefined ? [] : ["-S", socketPath];
    return spawnSync("tmux", [...socketArguments, ...tmuxArguments], { encoding: "utf8" });
}

// The = makes tmux compare the whole session name. No server running gives a failed exit code: that session is gone.
export function isTmuxSessionOpen(socketPath: string | undefined, sessionName: string): boolean {
    const hasSessionResult = executeDebtTmux(socketPath, ["has-session", "-t", `=${sessionName}`]);
    return hasSessionResult.status === 0;
}

export function closeTmuxSession(socketPath: string | undefined, sessionName: string): void {
    const killSessionResult = executeDebtTmux(socketPath, ["kill-session", "-t", `=${sessionName}`]);
    if (killSessionResult.status !== 0)
        throw new Error(`tmux could not close the session ${sessionName}: ${killSessionResult.stderr.trim()}`);
}
