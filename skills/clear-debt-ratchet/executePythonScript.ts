import { spawnSync } from "node:child_process";
import { getPythonCommand } from "../../debt-ratchet/debtPython.ts";
import { RefusedRenameError } from "./refusedRenameError.ts";

const REFUSAL_EXIT_CODE = 3;

// -B: Python writes no __pycache__ folder beside the script.
export function executePythonScript<Answer>(scriptPath: string, input: object): Answer {
    const [command, ...commandArguments] = getPythonCommand();
    const run = spawnSync(command, [...commandArguments, "-B", scriptPath], { input: JSON.stringify(input), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.status === REFUSAL_EXIT_CODE)
        throw new RefusedRenameError(run.stderr.trim());
    if (run.status !== 0)
        throw new Error(`${scriptPath} failed: ${run.stderr}`);
    return JSON.parse(run.stdout);
}
