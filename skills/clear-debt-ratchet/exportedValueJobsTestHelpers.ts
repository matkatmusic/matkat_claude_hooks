// test-helpers
import type { SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { listExportedValueJobs, type ExportedValueJob } from "./exportedValueJobs.ts";

// The file declares the exported value LIMIT on line 2.
export function listJobsForMessageLine(line: number, importerPaths: string[]): ExportedValueJob[] {
    const log: DebtLog = {
        files: { "a.ts": 1 },
        total: 1,
        details: { "a.ts": { eslintLines: [line], eslintMessages: [{ line, column: 1, message: "debt" }], longCommentLines: [], lineCount: 9, missingTest: false } },
    };
    const facts: SourceFacts = { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [{ name: "LIMIT", firstLine: 2, lastLine: 2 }] };
    return listExportedValueJobs("/repo", log, new Map([["/repo/a.ts", facts]]), new Map([["/repo/a.ts", new Set(importerPaths)]]));
}

export function createJob(sourcePath: string, importerPaths: string[]): ExportedValueJob {
    return { sourcePath, valueNames: ["LIMIT"], messages: [], fileSet: [sourcePath, ...importerPaths] };
}
