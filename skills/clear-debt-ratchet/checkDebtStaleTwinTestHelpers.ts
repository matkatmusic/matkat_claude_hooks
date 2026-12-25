// test-helpers Runs checkDebt.ts on a file of a temp repo that has an exception list.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createSplitRepo } from "./splitTestHelper.ts";

export function getListPath(): string {
    return ".claude_hooks/debt-ratchet/twinExceptions.json";
}

export function executeCheck(files: Record<string, string>, checkedPath: string) {
    const repo = createSplitRepo(files);
    const script = resolve(import.meta.dirname, "checkDebt.ts");
    return spawnSync("bun", [script, "--all", checkedPath], { cwd: repo, encoding: "utf8" });
}

// Both entries name line 1 of a.ts and of b.ts.
export function buildList(functionName: string): string {
    const locations = [{ file: "a.ts", line: 1 }, { file: "b.ts", line: 1 }];
    return JSON.stringify([{ functionName, locations, reason: "test" }]);
}

export function buildRepoFiles(listedName: string): Record<string, string> {
    const definition = "export function getOne(): number {\n    return 1;\n}\n";
    return { "a.ts": definition, "b.ts": definition, [getListPath()]: buildList(listedName) };
}
