// test-helpers Runs one list program of the walker with each list as one argument.
import { spawnSync } from "node:child_process";
import { join } from "node:path";

export function executeListProgram(programName: string, lists: string[][]): { status: number | null; stdout: string; stderr: string } {
    const listArguments: string[] = [];
    for (const list of lists)
        listArguments.push(list.join("\n"));
    const run = spawnSync("bun", [join(import.meta.dirname, programName), ...listArguments], { encoding: "utf8" });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
