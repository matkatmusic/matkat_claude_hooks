/* Out of use: S_TURN_OFF_OLD. The loop leaves no line for the user.
// The lines that a lap leaves for the user because of Python files.
import { LapActionName } from "./lapAction.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

export function listPythonRenameLines(action: LapActionName, log: DebtLog): string[] {
    const lines: string[] = [];
    if (action !== LapActionName.Rename)
        return lines;
    for (const entry of log.exportedFunctionsToRename ?? []) {
        const isPython = entry.path.endsWith(".py");
        if (isPython)
            lines.push(`left for you: ${entry.path}: ${entry.functionName} gets a new name. The Python rename tool does not follow getattr, strings or code outside .py files.`);
    }
    return lines;
}

// The Python form of callTracer.ts: there is none, so the user checks the new tests.
export function listPythonTestLines(action: LapActionName, log: DebtLog, fixFiles: string[]): string[] {
    if (action !== LapActionName.Fix)
        return [];
    for (const path of fixFiles) {
        const isPython = path.endsWith(".py");
        if (!isPython)
            continue;
        if (log.details[path]?.missingTest)
            return ["left for you: no script traces Python calls. Check that no new Python test starts tmux, claude, a network call or a live model."];
    }
    return [];
}
*/
