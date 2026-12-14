// Scans the whole repo for one lap. Stuck file names do not hide the other debt.
import { spawnSync } from "node:child_process";
import { listUnboxedLines } from "./cycleItems.ts";
import { readDebtOrder, type DebtLog } from "./orderDebtFixes.ts";
import { buildRunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { isEveryLineStuck } from "./stuckItems.ts";

export interface LapOrder {
    log: DebtLog;
    splitFiles: string[];
    // The scan checked only the file names.
    isNameScan: boolean;
    // The names of the stuck files, when a second scan checked the other debt.
    nameLog?: DebtLog;
}

// The output is captured, so only the JSON object of the lap reaches stdout.
function scanRepo(programArguments: string[]): void {
    const programPath = `${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`;
    const run = spawnSync("bun", [programPath, ...programArguments], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const hasFailed = run.status !== 0;
    if (hasFailed)
        throw new Error(`${programPath} failed: ${run.error?.message ?? run.stderr}`);
}

export function listNameLines(nameLog: DebtLog): string[] {
    return buildRunDebt(nameLog, [], [], [], []).fileName;
}

export function readLapOrder(state: RunState): LapOrder {
    scanRepo([]);
    const { log, splitFiles } = readDebtOrder();
    const isNameScan = log.isFileNameLayer === true;
    if (!isNameScan)
        return { log, splitFiles, isNameScan };
    // const hasOpenName = !isEveryLineStuck(listNameLines(log), state);
    // A name that is back after its box can be a cycle: only a full scan shows the other debt.
    const newNames = listUnboxedLines(state.boxShapes, listNameLines(log));
    const hasOpenName = !isEveryLineStuck(newNames, state);
    if (hasOpenName)
        return { log, splitFiles, isNameScan };
    scanRepo(["--skip-file-names"]);
    const otherOrder = readDebtOrder();
    return { log: otherOrder.log, splitFiles: otherOrder.splitFiles, isNameScan: false, nameLog: log };
}
