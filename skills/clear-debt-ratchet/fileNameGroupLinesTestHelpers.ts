// test-helpers
import type { DebtLog } from "./orderDebtFixes.ts";

export function createLog(isFileNameLayer: boolean): DebtLog {
    return { files: {}, total: 0, details: {}, isFileNameLayer };
}

export function createGroupLine(newPath: string): string {
    return `name group: ${JSON.stringify({ newPaths: [newPath], listedPaths: [] })}`;
}
