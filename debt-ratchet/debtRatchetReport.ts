#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
// import { existsSync, mkdirSync, writeFileSync } from "node:fs";
// import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { writeFileNameLayer } from "./fileNameLayer.ts";
import { basename, resolve } from "node:path";
// import { buildLedger, computeDebt, isLongFileWithEnoughDebt } from "./debtCompute.ts";
import { buildLedger, computeDebtForFiles, isLongFileWithEnoughDebt } from "./debtCompute.ts";
import { applyReflowToFile, listOverCapLines } from "../comment-length-limiter/reflowComments.ts";
import { DISPATCHER_DIR, getValues, readSettings } from "../shared/settings.ts";
import { filterUniqueDebtCheckedFiles } from "../shared/debtFiles.ts";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
// On-demand, non-blocking debt report: unlike the Stop hook, never blocks the turn.

// Not covered: `export { x as y }`, and methods of an exported class.
function listExportedNames(filePath: string, names: string[]): string[] {
  const hasNames = names.length > 0;
  if (!hasNames)
    return [];
  const source = readFileSync(filePath, "utf8");
  const exportList = new Bun.Transpiler({ loader: "ts" }).scan(source).exports;
  const exportedNames: string[] = [];
  for (const name of names) {
    const escapedName = name.replaceAll("$", "\\$");
    // The export list holds only "default" for a default export, so the source gives the name.
    const defaultExport = new RegExp(`^export default (async )?(function\\*? )?${escapedName}(?![\\w$])`, "m");
    const isNamedExport = exportList.includes(name);
    const isDefaultExport = defaultExport.test(source);
    const isExported = isNamedExport || isDefaultExport;
    if (isExported)
      exportedNames.push(name);
  }
  return exportedNames;
}

if (import.meta.main) {
  const gitRoot = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: process.cwd(), encoding: "utf8" });
  if (gitRoot.error)
    throw gitRoot.error;
  const repoRoot = gitRoot.stdout.trim();

  const submoduleList = spawnSync("git", ["submodule", "foreach", "--quiet", "--recursive", "pwd"], { cwd: repoRoot, encoding: "utf8" });
  if (submoduleList.error)
    throw submoduleList.error;
  const scanRoots = [repoRoot];
  const submoduleLines = submoduleList.stdout.split("\n");
  for (let i = 0; i < submoduleLines.length; i++) {
    const isEmpty = submoduleLines[i].length === 0;
    if (isEmpty)
      continue;
    scanRoots.push(submoduleLines[i]);
  }

  const absolutePaths: string[] = [];
  for (let r = 0; r < scanRoots.length; r++) {
    const lsFiles = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.ts", "*.html", "*.css"], { cwd: scanRoots[r], encoding: "utf8" });
    if (lsFiles.error)
      throw lsFiles.error;
    const lines = lsFiles.stdout.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const isEmpty = lines[i].length === 0;
      if (isEmpty)
        continue;
      const absolutePath = resolve(scanRoots[r], lines[i]);
      const existsOnDisk = existsSync(absolutePath);
      if (!existsOnDisk)
        continue;
      // absolutePaths.push(absolutePath);
      // git keeps the old name after a change of letter case only, so take that name from the disk.
      const diskPath = realpathSync.native(absolutePath);
      const isSameButCase = diskPath.toLowerCase() === absolutePath.toLowerCase();
      absolutePaths.push(isSameButCase ? diskPath : absolutePath);
    }
  }
  const files = filterUniqueDebtCheckedFiles(absolutePaths);

  // File names come first: while one is bad, no other check runs and no file changes.
  const hasBadFileNames = await writeFileNameLayer(files, repoRoot);
  if (hasBadFileNames)
    process.exit(0);

  const maxFileLines = Number(getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES);
  const overLimitFiles: string[] = [];
  const debtLines: string[] = [];
  const fileDebtCounts: Record<string, number> = {};
  // const details: Record<string, { eslintLines: number[]; longCommentLines: number[]; lineCount: number; missingTest: boolean }> = {};
  const details: DebtLog["details"] = {};
  const exportedFunctionsToRename: { path: string; functionName: string }[] = [];
  let fileCount = 0;
  // for (let i = 0; i < files.length; i++) {
  //   applyReflowToFile(files[i]);
  //   const debt = computeDebt(files[i]);
  for (let i = 0; i < files.length; i++)
    applyReflowToFile(files[i]);
  const debts = computeDebtForFiles(files);
  for (let i = 0; i < files.length; i++) {
    const debt = debts[i];
    if (debt === undefined)
      continue;
    for (const functionName of listExportedNames(files[i], debt.misnamedFunctionNames!))
      exportedFunctionsToRename.push({ path: files[i], functionName });
    const runs = applyReflowToFile(files[i]);
    const longCommentLines = listOverCapLines({ path: files[i], runs }).lines;
    fileDebtCounts[files[i]] = debt.current + longCommentLines.length;
    // details[files[i]] = { eslintLines: debt.lines, longCommentLines, lineCount: debt.lineCount, missingTest: debt.missingTest };
    details[files[i]] = { eslintLines: debt.lines, eslintMessages: debt.eslintMessages, longCommentLines, lineCount: debt.lineCount, missingTest: debt.missingTest };
    const isOverLineLimit = isLongFileWithEnoughDebt(debt.lineCount, fileDebtCounts[files[i]], maxFileLines, 0);
    if (isOverLineLimit)
      overLimitFiles.push(files[i]);
    const hasDebt = fileDebtCounts[files[i]] > 0;
    if (!hasDebt)
      continue;
    fileCount++;
    const printedLines = [...debt.lines, ...longCommentLines];
    const sedAddresses: string[] = [];
    for (let j = 0; j < printedLines.length; j++)
      sedAddresses.push(`${printedLines[j]}p`);
    debtLines.push(`${debt.file}: lines ${printedLines.join(",")}  show: nl -ba '${debt.file}' | sed -n '${sedAddresses.join(";")}'`);
  }

  const ledger = buildLedger(fileDebtCounts);
  const total = ledger.total;
  const logFolder = getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
  mkdirSync(logFolder, { recursive: true });
  const logPath = `${logFolder}/repo-${basename(repoRoot)}.json`;
  // writeFileSync(logPath, JSON.stringify({ ...ledger, details }, null, 2));
  writeFileSync(logPath, JSON.stringify({ ...ledger, details, exportedFunctionsToRename }, null, 2));

  const hasOverLimitFiles = overLimitFiles.length > 0;
  if (total === 0) {
    if (!hasOverLimitFiles)
      console.log("No style debt found across the repo.");
  }
  else {
    console.log(`Style debt exists: ${total} flagged line(s) across ${fileCount} file(s). Not urgent, address when convenient.`);
    console.log(debtLines.join("\n"));
  }
  if (hasOverLimitFiles)
    console.log(`Files over the ${maxFileLines}-line limit: ${overLimitFiles.join(", ")}`);
  console.log(`Debt log written: ${logPath}`);
}
