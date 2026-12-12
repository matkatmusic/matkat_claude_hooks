import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { getPythonCommand } from "../../debt-ratchet/debtPython.ts";
import type { LineKind } from "./commentLineKinds.ts";

// The last kind is "other", so it closes the last run.
export function listPythonRuns(kinds: LineKind[]): number[][] {
    const runs: number[][] = [];
    let run: number[] = [];
    for (let index = 0; index < kinds.length; index++) {
        const isTextComment = kinds[index] === "prose";
        if (isTextComment)
            run.push(index);
        const isRunEnd = !isTextComment && run.length > 0;
        if (isRunEnd) {
            runs.push(run);
            run = [];
        }
    }
    return runs;
}

export function listPythonCodeLines(source: string, runs: number[][]): number[] {
    const [command, ...commandArguments] = getPythonCommand();
    const scriptArguments = [...commandArguments, "-B", resolve(import.meta.dirname, "listPythonCodeLines.py")];
    const input = JSON.stringify({ source, runs });
    const result = spawnSync(command, scriptArguments, { cwd: import.meta.dirname, encoding: "utf8", input, maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    const isFailed = result.status !== 0;
    if (isFailed)
        throw new Error(result.stderr);
    return JSON.parse(result.stdout).codeLineIndexes;
}
