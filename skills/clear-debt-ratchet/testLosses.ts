// Lists the tests that are off or gone since the snapshot. It changes no file.
import { existsSync, readFileSync } from "node:fs";
import type { FileTexts } from "./testGuard.ts";
import { findTestChanges, readFileTexts } from "./testGuardPart4.ts";

export function listTestLosses(repoRoot: string, snapshotPath: string): { filePath: string; line: string }[] {
    // checkDebt.ts also runs outside the loop, where no snapshot is.
    const hasSnapshot = existsSync(snapshotPath);
    if (!hasSnapshot)
        return [];
    const before = JSON.parse(readFileSync(snapshotPath, "utf8")) as FileTexts;
    const losses: { filePath: string; line: string }[] = [];
    for (const line of findTestChanges(before, readFileTexts(repoRoot)).lines) {
        const isLoss = line.includes(": test turned off: ");
        if (isLoss)
            losses.push({ filePath: line.split(": test turned off: ")[0], line });
    }
    return losses;
}
