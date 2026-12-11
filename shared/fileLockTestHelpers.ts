// test-helpers
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createTeamFilePath(): string {
    const folder = mkdtempSync(`${tmpdir()}/file-lock-`);
    return join(folder, "team.json");
}
