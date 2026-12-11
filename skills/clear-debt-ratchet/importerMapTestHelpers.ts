// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/importer map-`));
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}
