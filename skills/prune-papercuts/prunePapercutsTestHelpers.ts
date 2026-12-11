// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface TempFiles {
    pruneJsonPath: string;
    papercutsPath: string;
}

export function createTempFiles(papercutsLines: string[], pruneElements: object[]): TempFiles {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), "prune-papercuts-")));
    const pruneJsonPath = join(folder, "prune.json");
    const papercutsPath = join(folder, "papercuts.md");
    writeFileSync(pruneJsonPath, JSON.stringify(pruneElements));
    writeFileSync(papercutsPath, papercutsLines.join("\n") + "\n");
    return { pruneJsonPath, papercutsPath };
}
