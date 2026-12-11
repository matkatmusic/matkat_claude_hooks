// test-helpers
import type { DebtLog } from "./orderDebtFixes.ts";

export function getMaxFileLines(): number {
    return 100;
}

export function buildLog(lineCount: number, debtCount: number): DebtLog {
    return {
        files: { "a.ts": debtCount },
        total: debtCount,
        details: { "a.ts": { eslintLines: [], longCommentLines: [], lineCount, missingTest: false } },
    };
}
