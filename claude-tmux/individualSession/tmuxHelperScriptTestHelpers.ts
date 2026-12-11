// test-helpers
import { spawnSync } from "node:child_process";
import { join } from "node:path";

export function spawnTmuxHelperScriptInFolder(workingFolder: string, environment: NodeJS.ProcessEnv) {
    return spawnSync("bun", [`${import.meta.dirname}/tmuxHelper.ts`], {
        encoding: "utf8",
        cwd: workingFolder,
        input: JSON.stringify({ prompt: "/tmux-new-helper", cwd: workingFolder, session_title: "t", transcript_path: join(workingFolder, "t.jsonl") }),
        env: environment,
    });
}
