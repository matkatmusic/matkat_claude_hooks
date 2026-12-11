// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createProjectFolderWithLog(logText: string | undefined): string {
    const projectFolder = mkdtempSync(join(tmpdir(), "prune-papercuts-"));
    if (logText === undefined)
        return projectFolder;
    mkdirSync(join(projectFolder, ".claude"));
    writeFileSync(join(projectFolder, ".claude", "papercuts.md"), logText);
    return projectFolder;
}
