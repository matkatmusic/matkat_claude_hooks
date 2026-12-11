// test-helpers
import { spawnSync } from "node:child_process";

export function executeLeadJobDirectlyWithBun(scriptArguments: string[], environment: Record<string, string>) {
    const environmentWithoutTeam: Record<string, string | undefined> = { ...process.env, BUN_JSC_useTailCalls: "0" };
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_NAME;
    delete environmentWithoutTeam.CLAUDE_TMUX_TEAM_JOB;
    return spawnSync("bun", [`${import.meta.dirname}/leadJobDirectly.ts`, ...scriptArguments], { encoding: "utf8", cwd: import.meta.dirname, env: { ...environmentWithoutTeam, ...environment } });
}
