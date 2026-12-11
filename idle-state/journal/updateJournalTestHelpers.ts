// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// 2030-01-01 is a Tuesday, so its week starts on 2029-12-31.
export function createJournalFiles(input: unknown) {
    const projectRoot = mkdtempSync(join(tmpdir(), "journal-"));
    const folder = join(projectRoot, ".claude_hooks", "journal");
    const files = {
        projectRoot,
        journalFile: join(folder, "journal-2029-12-31-1.json"),
        diagramFile: join(folder, "journal-2029-12-31-1.mmd"),
        inputFile: join(projectRoot, "input.json"),
    };
    writeFileSync(files.inputFile, JSON.stringify(input));
    return files;
}
