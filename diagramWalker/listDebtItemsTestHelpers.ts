// test-helpers
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";

interface FileOfLog {
    path: string;
    lineCount: number;
    missingTest?: boolean;
    longCommentLines?: number[];
    messages?: { line: number; column: number; message: string }[];
}

export function createLogOfFiles(files: FileOfLog[], isFileNameLayer: boolean = false): DebtLog {
    const log: DebtLog = { files: {}, total: 0, details: {}, isFileNameLayer };
    for (const file of files) {
        const messages = file.messages ?? [];
        const longCommentLines = file.longCommentLines ?? [];
        const missingTest = file.missingTest ?? false;
        const debtCount = messages.length + longCommentLines.length + (missingTest ? 1 : 0);
        log.files[file.path] = debtCount;
        log.total += debtCount;
        log.details[file.path] = { eslintLines: [], eslintMessages: messages, longCommentLines, lineCount: file.lineCount, missingTest };
    }
    return log;
}
