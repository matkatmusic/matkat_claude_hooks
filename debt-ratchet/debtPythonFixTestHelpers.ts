// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function writePythonSample(fileName: string, text: string): { folder: string; filePath: string } {
    const folder = mkdtempSync(join(tmpdir(), "ruff-"));
    const filePath = join(folder, fileName);
    writeFileSync(filePath, text);
    return { folder, filePath };
}
