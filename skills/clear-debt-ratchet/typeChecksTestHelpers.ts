// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { strict as assert } from "node:assert";

function executeGitInFixture(folder: string, gitArguments: string[]): void {
    const identity = ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "protocol.file.allow=always"];
    const run = spawnSync("git", [...identity, ...gitArguments], { cwd: folder, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
}

function createRepo(paths: string[]): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/type checks-`));
    executeGitInFixture(repo, ["init", "-q"]);
    for (const path of paths) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, "{}\n");
    }
    executeGitInFixture(repo, ["add", "-f", "."]);
    return repo;
}

export function createFixtureRepo(): string {
    const library = createRepo(["tsconfig.json"]);
    executeGitInFixture(library, ["commit", "-q", "-m", "library"]);
    const repo = createRepo(["app/tsconfig.json", "gone/tsconfig.json", "plugin/.claude-plugin/tsconfig.json"]);
    executeGitInFixture(repo, ["submodule", "add", "-q", library, "library"]);
    rmSync(`${repo}/gone/tsconfig.json`);
    return repo;
}
