// test-helpers Makes paths that were listed and are then gone, and runs the Python importer list on them.
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createFolder(): string {
    return realpathSync(mkdtempSync(join(tmpdir(), "gone-files-")));
}

// a removed file, a file in a removed folder, a parent that is now a file, and a file that is now a folder
export function listGonePaths(folder: string, extension: string): string[] {
    writeFileSync(join(folder, "plainFile"), "");
    mkdirSync(join(folder, `nowFolder${extension}`));
    return [
        join(folder, `removed${extension}`),
        join(folder, "removedFolder", `a${extension}`),
        join(folder, "plainFile", `a${extension}`),
        join(folder, `nowFolder${extension}`),
    ];
}

export function listPythonImporters(paths: string[], oldPath: string): SpawnSyncReturns<string> {
    const code = `import json, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from splitPythonImporters import listImporters
print(json.dumps([str(path) for path, _, _ in listImporters(json.loads(sys.argv[2]), Path(sys.argv[3]))]))`;
    const scriptFolder = join(import.meta.dirname, "../../skills/clear-debt-ratchet");
    return spawnSync("python3", ["-B", "-c", code, scriptFolder, JSON.stringify(paths), oldPath], { encoding: "utf8" });
}
