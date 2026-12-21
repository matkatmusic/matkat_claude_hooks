// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";

export interface PrivateTmuxServer {
    folder: string;
    socketPath: string;
}

export function createPrivateTmuxServer(): PrivateTmuxServer {
    // A tmux socket path has a length limit, so the folder is short.
    const folder = mkdtempSync("/tmp/dws-");
    return { folder, socketPath: join(folder, "tmux.sock") };
}

export function launchPrivateTmuxSession(server: PrivateTmuxServer, sessionName: string): string {
    const newSessionResult = spawnSync("tmux", ["-S", server.socketPath, "new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, "sleep 600"], { encoding: "utf8" });
    if (newSessionResult.status !== 0)
        throw new Error(newSessionResult.stderr);
    return newSessionResult.stdout.trim();
}

export function openPrivateTmuxWindow(server: PrivateTmuxServer, sessionName: string): void {
    spawnSync("tmux", ["-S", server.socketPath, "new-window", "-d", "-t", `=${sessionName}:`, "sleep 600"], { encoding: "utf8" });
}

export function isPrivateTmuxSessionOpen(server: PrivateTmuxServer, sessionName: string): boolean {
    const hasSessionResult = spawnSync("tmux", ["-S", server.socketPath, "has-session", "-t", `=${sessionName}`]);
    return hasSessionResult.status === 0;
}

export function closePrivateTmuxSession(server: PrivateTmuxServer, sessionName: string): void {
    spawnSync("tmux", ["-S", server.socketPath, "kill-session", "-t", `=${sessionName}`]);
}

function isProcessRunning(processId: number): boolean {
    return spawnSync("ps", ["-p", String(processId)]).status === 0;
}

// -S names the socket: tmux cannot reach the user's server. kill-server returns a few milliseconds before the server process ends.
function closePrivateTmuxServer(server: PrivateTmuxServer): void {
    const processIdResult = spawnSync("tmux", ["-S", server.socketPath, "display-message", "-p", "#{pid}"], { encoding: "utf8" });
    spawnSync("tmux", ["-S", server.socketPath, "kill-server"]);
    const isServerAlive = processIdResult.status === 0;
    if (isServerAlive) {
        const deadline = Date.now() + 5000;
        while (isProcessRunning(Number(processIdResult.stdout))) {
            if (Date.now() > deadline)
                throw new Error(`The private tmux server ${processIdResult.stdout.trim()} did not exit.`);
            Bun.sleepSync(10);
        }
    }
    rmSync(server.folder, { recursive: true, force: true });
}

export async function executeWithPrivateTmuxServer<Result>(body: (server: PrivateTmuxServer) => Promise<Result>): Promise<Result> {
    const server = createPrivateTmuxServer();
    try {
        return await body(server);
    }
    finally {
        closePrivateTmuxServer(server);
    }
}
