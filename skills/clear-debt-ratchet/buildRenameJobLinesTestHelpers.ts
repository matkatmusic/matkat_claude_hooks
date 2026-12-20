// test-helpers
import { spawnSync } from "node:child_process";

export function listCommandLines(lines: string[]): string[] {
    const commandLines: string[] = [];
    for (const line of lines) {
        const isCommand = line.startsWith("bun ");
        if (isCommand)
            commandLines.push(line);
    }
    return commandLines;
}

export function listShellArguments(commandLine: string): string[] {
    const argumentsText = commandLine.slice("bun ".length);
    const run = spawnSync("sh", ["-c", `printf '%s\\n' ${argumentsText}`], { encoding: "utf8" });
    return run.stdout.split("\n").slice(0, -1);
}
