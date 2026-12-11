// test-helpers
import { spawnSync } from "node:child_process";

export function executeLapProgram(repo: string, program: string, ...programArguments: string[]): { status: number | null; stdout: string; stderr: string } {
    return spawnSync("bun", [`${import.meta.dirname}/${program}`, ...programArguments], { cwd: repo, encoding: "utf8" });
}
