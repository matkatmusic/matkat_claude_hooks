// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

export function createCommittedRepoWithFiles(directoryPrefix: string, fileContents: Record<string, string>): string {
    const dir = mkdtempSync(`${tmpdir()}/${directoryPrefix}`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    for (const [fileName, contents] of Object.entries(fileContents)) {
        writeFileSync(`${dir}/${fileName}`, contents);
    }
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    return dir;
}
