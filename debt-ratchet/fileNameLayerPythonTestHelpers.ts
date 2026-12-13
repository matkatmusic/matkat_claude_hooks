// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function setUpFolderWithFiles(names: string[]): { folder: string; filePaths: string[] } {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/fileNameLayerPython-`));
    const filePaths: string[] = [];
    for (const name of names) {
        const filePath = `${folder}/${name}`;
        writeFileSync(filePath, "");
        filePaths.push(filePath);
    }
    return { folder, filePaths };
}
