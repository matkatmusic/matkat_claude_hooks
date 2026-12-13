// test-helpers Runs the rename command on a .py function in a temp repo.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createSplitRepo } from "./splitTestHelper.ts";

export function getPythonDefinition(): string {
    return "def userCheck():\n    return 1\n";
}

export function executePythonRename(files: Record<string, string>, newName: string) {
    const repo = createSplitRepo(files);
    const script = resolve(import.meta.dirname, "renameExportedFunction.ts");
    return { repo, run: spawnSync("bun", [script, "mod.py", "userCheck", newName], { cwd: repo, encoding: "utf8" }) };
}
