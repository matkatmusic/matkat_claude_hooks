import { spawnSync } from "node:child_process";
import { getPythonCommand } from "../../debt-ratchet/debtPython.ts";

// -B: Python writes no __pycache__ folder beside the script.
export function executePythonScript<Answer>(scriptPath: string, input: object): Answer {
    const [command, ...commandArguments] = getPythonCommand();
    const run = spawnSync(command, [...commandArguments, "-B", scriptPath], { input: JSON.stringify(input), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.status !== 0)
        throw new Error(`${scriptPath} failed: ${run.stderr}`);
    return JSON.parse(run.stdout);
}
