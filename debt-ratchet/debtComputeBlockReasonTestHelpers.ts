// test-helpers
import type { FileDebt } from "./debtCompute.ts";
import { blockReason } from "./debtComputeBlockReason.ts";
import { getDebtLimits } from "./debtRatchetTestHelpers.ts";

export function findReasonEntryOfFlaggedHtmlAndTsFiles(prefix: string): string {
    const htmlFile: FileDebt = { file: "/x/page.html", current: 10, lines: [3], reformatted: false, lineCount: 10, missingTest: false };
    const tsFile: FileDebt = { file: "/x/long.ts", current: 10, lines: [4], reformatted: false, lineCount: 10, missingTest: false };
    const reason = blockReason([htmlFile, tsFile], 20, undefined, [], getDebtLimits()) ?? "";
    const reasonLines = reason.split("\n");
    let entry = "";
    for (let i = 0; i < reasonLines.length; i++) {
        const startsWithPrefix = reasonLines[i].startsWith(prefix);
        if (startsWithPrefix)
            entry = reasonLines[i];
    }
    return entry;
}
