// PostToolUse: join wrapped comments in the edited file onto one line and report them.
import { existsSync, readFileSync } from "node:fs";
import { applyReflowToFile } from "./reflowComments.ts";
import { formatReflows } from "./reflowReport.ts";

function containsJoinedRun(runs: ReturnType<typeof applyReflowToFile>): boolean {
    for (const run of runs) {
        if (run.joined)
            return true;
    }
    return false;
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const path = input.tool_input?.file_path;
    const pathIsString = typeof path === "string";
    const pathExists = pathIsString && existsSync(path);
    if (!pathExists)
        process.exit(0);
    const runs = applyReflowToFile(path);
    const anyJoined = containsJoinedRun(runs);
    if (!anyJoined)
        process.exit(0);
    process.stdout.write(`${JSON.stringify({
        hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: formatReflows([{ path, runs }], []) },
    })}\n`);
}

if (import.meta.main) {
    main();
}
