// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";

export function createPythonRepoWithFiles(fileContents: Record<string, string>): string {
    const repoRoot = mkdtempSync(`${tmpdir()}/python-test-file-`);
    for (const [relativePath, contents] of Object.entries(fileContents)) {
        const filePath = `${repoRoot}/${relativePath}`;
        const folder = dirname(filePath);
        mkdirSync(folder, { recursive: true });
        writeFileSync(filePath, contents);
    }
    return repoRoot;
}
