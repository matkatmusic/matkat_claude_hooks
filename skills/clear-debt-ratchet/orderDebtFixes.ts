#!/usr/bin/env bun
// Splits the debt log files into files to split first (one at a time) and files to fix after (in parallel).
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
// import { isLongFileWithEnoughDebt } from "../../debt-ratchet/debtCompute.ts";
import { isLongFileWithEnoughDebt, type EslintMessage } from "../../debt-ratchet/debtCompute.ts";

const SPLIT_MIN_FILE_DEBT = 0;

export type DebtLog = {
  files: { [path: string]: number };
  total: number;
  details: {
    // [path: string]: { eslintLines: number[]; longCommentLines: number[]; lineCount: number; missingTest: boolean };
    // A log from an older report has no eslintMessages.
    [path: string]: { eslintLines: number[]; eslintMessages?: EslintMessage[]; longCommentLines: number[]; lineCount: number; missingTest: boolean };
  };
  exportedFunctionsToRename?: { path: string; functionName: string }[];
  // The log holds only file name items. They are renamed before any other debt is checked.
  isFileNameLayer?: boolean;
};

export function orderDebtFixes(log: DebtLog, maxFileLines: number): { splitFiles: string[]; fixFiles: string[] } {
  const splitFiles: string[] = [];
  const fixFiles: string[] = [];
  const paths = Object.keys(log.files);
  for (const path of paths) {
    const isOverLineLimit = isLongFileWithEnoughDebt(log.details[path].lineCount, log.files[path], maxFileLines, SPLIT_MIN_FILE_DEBT);
    if (isOverLineLimit) {
      splitFiles.push(path);
      continue;
    }
    const hasDebt = log.files[path] > 0;
    if (hasDebt)
      fixFiles.push(path);
  }
  return { splitFiles, fixFiles };
}

// The debt log of the git repo that holds the folder. The log itself may not exist.
// export function readDebtPaths(folder: string): { logPath: string; maxFileLines: number } {
export function readDebtPaths(folder: string): { logPath: string; maxFileLines: number; repoRoot: string } {
  const gitRoot = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: folder, encoding: "utf8" });
  if (gitRoot.error)
    throw gitRoot.error;
  const isGitRepo = gitRoot.status === 0;
  if (!isGitRepo)
    throw new Error(`${folder} is not inside a git repo: ${gitRoot.stderr}`);
  const repoRoot = gitRoot.stdout.trim();
  const values = getValues(readSettings(DISPATCHER_DIR), "debtRatchet");
  const logPath = `${values.CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR}/repo-${basename(repoRoot)}.json`;
  const maxFileLines = Number(values.CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES);
  // return { logPath, maxFileLines };
  return { logPath, maxFileLines, repoRoot };
}

// Reads the debt log of the git repo that holds the current folder, and orders its files.
export function readDebtOrder(): { logPath: string; maxFileLines: number; log: DebtLog; splitFiles: string[]; fixFiles: string[] } {
  // const gitRoot = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: process.cwd(), encoding: "utf8" });
  // if (gitRoot.error)
  //   throw gitRoot.error;
  // const repoRoot = gitRoot.stdout.trim();
  // const values = getValues(readSettings(DISPATCHER_DIR), "debtRatchet");
  // const logPath = `${values.CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR}/repo-${basename(repoRoot)}.json`;
  // const maxFileLines = Number(values.CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES);
  const { logPath, maxFileLines } = readDebtPaths(process.cwd());
  const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
  const { splitFiles, fixFiles } = orderDebtFixes(log, maxFileLines);
  return { logPath, maxFileLines, log, splitFiles, fixFiles };
}

if (import.meta.main) {
  const { logPath, maxFileLines, log, splitFiles, fixFiles } = readDebtOrder();
  const wantsRenames = process.argv[2] === "--renames";
  if (wantsRenames) {
    const hasRenameList = log.exportedFunctionsToRename !== undefined;
    if (!hasRenameList)
      throw new Error(`${logPath} has no exportedFunctionsToRename. Run debtRatchetReport.ts again.`);
    console.log(JSON.stringify(log.exportedFunctionsToRename, null, 2));
  }
  else {
    // console.log(JSON.stringify({ logPath, maxFileLines, splitFiles, fixFiles }, null, 2));
    console.log(JSON.stringify({ logPath, maxFileLines, fixFileCount: fixFiles.length, splitFiles }, null, 2));
  }
}
