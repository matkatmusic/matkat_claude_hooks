// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";

// A new git repo outside dotfiles.
export function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix workflow folder-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    return repo;
}
