// test-helpers A debt log with one .py file.
import type { DebtLog } from "./orderDebtFixes.ts";

export function createPythonLog(missingTest: boolean): DebtLog {
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest };
    return { files: { "a.py": 1 }, total: 1, details: { "a.py": detail } };
}
