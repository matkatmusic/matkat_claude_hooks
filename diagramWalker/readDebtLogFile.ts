// Reads a debt log file and the line limit. The commands that read a debt log share it.
import { readFileSync } from "node:fs";
import { readDebtPaths, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";

export function readDebtLogFile(logPath: string): { log: DebtLog; maxFileLines: number } {
    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    // The limit is a setting of the dispatcher: it is the same for each repo.
    const { maxFileLines } = readDebtPaths(import.meta.dirname);
    return { log, maxFileLines };
}
