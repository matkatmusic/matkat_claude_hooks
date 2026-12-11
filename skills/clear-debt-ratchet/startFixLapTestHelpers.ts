// test-helpers
import { readFileSync, writeFileSync } from "node:fs";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createFolder, writeDebtLog } from "./skillBodyTestHelper.ts";
import type { LapSettings } from "./startFixLap.ts";

// One file loads, one throws at load, one holds only an exported value.
export function createPhaseRepo(): { settings: LapSettings; log: DebtLog; fixFiles: string[] } {
    const repo = createFolder();
    const fixFiles = ["good.ts", "bad.ts", "values.ts"];
    writeDebtLog(repo, `${repo}/log.json`, fixFiles, []);
    writeFileSync(`${repo}/good.ts`, "export function getValue(): number {\n    return 1;\n}\n");
    writeFileSync(`${repo}/bad.ts`, "throw new Error(\"broken\");\n");
    writeFileSync(`${repo}/values.ts`, "export const VALUES: string[] = [];\n");
    const settings = { maxHelpers: 2, filesPerAgent: 1, repoRoot: repo, logPath: `${repo}/log.json`, maxFileLines: 100 };
    return { settings, log: JSON.parse(readFileSync(`${repo}/log.json`, "utf8")), fixFiles };
}
