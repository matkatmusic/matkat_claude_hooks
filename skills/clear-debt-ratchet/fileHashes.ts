// A hash of each file of the repo and its submodules. A run sees from it that code changed.
import { createHash } from "node:crypto";
// import { readFileSync } from "node:fs";
import { readBytesIfPresent } from "./listedFiles.ts";
import { listRepoFiles } from "./repoFiles.ts";

// listRepoFiles lists only files that exist, and no file that git ignores.
export function listFileHashes(repoRoot: string): Record<string, string> {
    const fileHashes: Record<string, string> = {};
    for (const filePath of listRepoFiles(repoRoot)) {
        const bytes = readBytesIfPresent(filePath);
        if (bytes === undefined)
            continue;
        const hash = createHash("sha256");
        // hash.update(readFileSync(filePath));
        hash.update(bytes);
        fileHashes[filePath] = hash.digest("hex");
    }
    return fileHashes;
}
