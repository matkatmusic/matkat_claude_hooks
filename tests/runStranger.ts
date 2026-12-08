// Stranger test: 58 hook rows, 40 live in tmux and 18 direct; run with bun.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { parseArgs } from "node:util";
import { tmux_lib } from "./external/tmux_lib/tmuxLib.ts";
import { buildBed } from "./strangerBed.ts";
import { getIdleMarginSeconds, getIdleMilliseconds, getIdleProgramPattern, type Row } from "./strangerConstants.ts";
import { addRow, printTable } from "./strangerEvidence.ts";
import { executeExitRows, executeStopFailureRow } from "./strangerExit.ts";
import { executeFirstSession } from "./strangerFirst.ts";
import { executeDirectRows } from "./strangerDirectRows.ts";
import { getTmuxPane, listFilesWithSuffix, wrapShellWord } from "./strangerHelpers.ts";
import { addIdleProgramRow, executeSecondSession } from "./strangerSecond.ts";
import { executeSubfolderSession } from "./strangerSubfolder.ts";
import { executeParentFilesRow, executeThirdSession } from "./strangerThird.ts";

function launchInTmux(): never {
    const argumentWords: string[] = [];
    for (const argument of process.argv.slice(2)) {
        argumentWords.push(wrapShellWord(argument));
    }
    const command = ["BUN_JSC_useTailCalls=0", wrapShellWord(process.execPath), wrapShellWord(import.meta.filename), ...argumentWords].join(" ") + "; read";
    const result = spawnSync("tmux", ["new-session", "-s", "stranger-test", "-x", "200", "-y", "60", command], { stdio: "inherit" });
    process.exit(result.status ?? 1);
}

function parseBedAndConfig(): [string, string] {
    const { values } = parseArgs({ options: { bed: { type: "string" }, config: { type: "string" } } });
    if (values.bed === undefined) {
        throw new Error("--bed is required: new folder for the test bed");
    }
    if (values.config === undefined) {
        throw new Error("--config is required: signed-in Claude config folder");
    }
    return [path.resolve(values.bed), path.resolve(values.config)];
}

function executeLiveRows(rows: Row[], bed: string, config: string): void {
    buildBed(bed, config);
    const first = executeFirstSession(rows, bed, config);
    tmux_lib.tmux_killPane(first.name);
    const second = executeSecondSession(rows, bed, config);
    const hasExited = tmux_lib.tmux_waitForPaneClose(second.name, getIdleMilliseconds() / 1000 + getIdleMarginSeconds());
    const stateFiles = listFilesWithSuffix(path.join(bed, "project", ".idleState"), ".json");
    addIdleProgramRow(rows, second, stateFiles);
    const third = executeThirdSession(rows, bed, config, second, stateFiles, hasExited);
    executeParentFilesRow(rows, third, bed);
    executeExitRows(rows, third, bed);
    executeSubfolderSession(rows, bed, config);
    executeStopFailureRow(rows, bed, config);
}

function closeTest(rows: Row[]): void {
    spawnSync("pkill", ["-f", getIdleProgramPattern()]);
    tmux_lib.tmux_killOtherPanes(getTmuxPane());
    printTable(rows);
}

async function executeAllRows(rows: Row[], bed: string, config: string): Promise<void> {
    try {
        executeLiveRows(rows, bed, config);
        for (const result of await executeDirectRows(bed, config)) {
            addRow(rows, result.number, result.hook, null, result.ok, result.evidence);
        }
    }
    finally {
        closeTest(rows);
    }
}

function containsFailedRow(rows: Row[]): boolean {
    for (const row of rows) {
        if (!row.ok) {
            return true;
        }
    }
    return false;
}

async function main(): Promise<void> {
    if (process.env.TMUX_PANE === undefined) {
        launchInTmux();
    }
    const [bed, config] = parseBedAndConfig();
    const rows: Row[] = [];
    await executeAllRows(rows, bed, config);
    const hasFailedRow = containsFailedRow(rows);
    process.exit(hasFailedRow ? 1 : 0);
}

if (import.meta.main) {
    main();
}
