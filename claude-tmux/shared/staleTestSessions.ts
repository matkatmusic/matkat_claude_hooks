// A killed test run never closes its tmux sessions: the next run closes them.
import { spawnSync } from "node:child_process";

function isProcessAlive(processId: number): boolean {
    const probe = spawnSync("kill", ["-0", String(processId)]);
    return probe.status === 0;
}

function listSessionNamesWithPrefix(namePrefix: string): string[] {
    const listing = spawnSync("tmux", ["list-sessions", "-F", "#{session_name}"], { encoding: "utf8" });
    const sessionNames: string[] = [];
    for (const sessionName of listing.stdout.split("\n")) {
        const hasPrefix = sessionName.startsWith(`${namePrefix}-`);
        if (hasPrefix)
            sessionNames.push(sessionName);
    }
    return sessionNames;
}

// A test session is named <prefix>-<process id of the test run>-<case>.
function readRunProcessId(sessionName: string, namePrefix: string): number {
    const nameAfterPrefix = sessionName.slice(namePrefix.length + 1);
    return Number(nameAfterPrefix.split("-")[0]);
}

export function closeSessionsOfDeadTestRuns(namePrefix: string): void {
    for (const sessionName of listSessionNamesWithPrefix(namePrefix)) {
        const isRunAlive = isProcessAlive(readRunProcessId(sessionName, namePrefix));
        if (!isRunAlive)
            spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
    }
}
