// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

export function executeGit(repoFolder: string, gitArguments: string[]): void {
    const result = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...gitArguments], { cwd: repoFolder, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
}

export function createRepoWithCommit(parentFolder: string, branch: string, message: string): string {
    const repoFolder = join(parentFolder, "repo");
    mkdirSync(repoFolder);
    executeGit(repoFolder, ["-c", `init.defaultBranch=${branch}`, "init", "-q"]);
    executeGit(repoFolder, ["commit", "-q", "--allow-empty", "-m", message]);
    return repoFolder;
}
