#!/usr/bin/env bun
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { findEditedFilePaths } from "../shared/debtTranscript.ts";
import { findSubagentEditedFilePaths } from "../shared/debtSubagentTranscript.ts";
import { filterUniqueDebtCheckedFiles } from "../shared/debtFiles.ts";
import { getSetting } from "../shared/settings.ts";
import { computeDebt, blockReason, buildLedger, type DebtLimits, type FileDebt } from "./debtCompute.ts";
import { removeOldLedgers } from "./debtRatchetLedgerCleanup.ts";
// Stop hook: blocks the turn if its edits raised eslint violation counts above the HEAD baseline.

interface StopHookInput {
    settings?: Record<string, string>;
    session_id: string;
    stop_hook_active?: boolean;
    agent_transcript_path?: string;
    transcript_path: string;
    hook_event_name: string;
}

interface SavedLedger {
    files: Record<string, number>;
    total: number | undefined;
}

function readLimits(input: StopHookInput): DebtLimits {
    return {
        maxFileLines: Number(getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES")),
        debtTarget: Number(getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_DEBT_TARGET")),
        fixBatchSize: Number(getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_FIX_BATCH_SIZE")),
        minFileDebt: Number(getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_MIN_FILE_DEBT")),
    };
}

function readChainBlocks(input: StopHookInput, blocksPath: string): number {
    const isReentrant = input.stop_hook_active === true;
    const hasBlocksFile = existsSync(blocksPath);
    const shouldReadBlocks = isReentrant && hasBlocksFile;
    if (shouldReadBlocks)
        return Number(readFileSync(blocksPath, "utf8"));
    return 0;
}

function collectSubagentEditedFiles(transcriptPath: string, turnStartTimestamp: string): string[] {
    const transcriptDir = dirname(transcriptPath);
    const sessionId = basename(transcriptPath, ".jsonl");
    const subagentsDir = join(transcriptDir, sessionId, "subagents");
    return findSubagentEditedFilePaths(subagentsDir, turnStartTimestamp);
}

function collectEditedFiles(input: StopHookInput): string[] {
    if (typeof input.agent_transcript_path === "string") {
        const hasAgentTranscript = existsSync(input.agent_transcript_path);
        if (!hasAgentTranscript)
            process.exit(0);
        return findEditedFilePaths(readFileSync(input.agent_transcript_path, "utf8")).files;
    }
    const turn = findEditedFilePaths(readFileSync(input.transcript_path, "utf8"));
    const files = turn.files;
    const turnStartTimestamp = turn.turnStartTimestamp;
    const hasTurnStart = turnStartTimestamp !== undefined;
    if (hasTurnStart)
        files.push(...collectSubagentEditedFiles(input.transcript_path, turnStartTimestamp));
    return files;
}

function removeDeletedFiles(files: string[]): void {
    for (let i = files.length - 1; i >= 0; i--) {
        const isDeleted = !existsSync(files[i]);
        if (isDeleted)
            files.splice(i, 1);
    }
}

function computeFileDebts(files: string[]): FileDebt[] {
    const debts: FileDebt[] = [];
    const uniqueFiles = filterUniqueDebtCheckedFiles(files);
    for (let i = 0; i < uniqueFiles.length; i++) {
        const debt = computeDebt(uniqueFiles[i]);
        if (!debt)
            continue;
        debts.push(debt);
    }
    return debts;
}

function collectTestFiles(files: string[]): string[] {
    const testFiles: string[] = [];
    for (let i = 0; i < files.length; i++) {
        const isDotTestFile = files[i].endsWith(".test.ts");
        const isSpecFile = files[i].endsWith(".spec.ts");
        const isTestFile = isDotTestFile || isSpecFile;
        const alreadyAdded = testFiles.includes(files[i]);
        const isNewTestFile = isTestFile && !alreadyAdded;
        if (isNewTestFile)
            testFiles.push(files[i]);
    }
    return testFiles;
}

function buildTestFileDebts(testFiles: string[]): FileDebt[] {
    const testFileDebts: FileDebt[] = [];
    for (let i = 0; i < testFiles.length; i++) {
        const testSource = readFileSync(testFiles[i], "utf8");
        const trimmedSource = testSource.trimEnd();
        const lineCount = trimmedSource.split("\n").length;
        testFileDebts.push({ file: testFiles[i], current: 0, lines: [], reformatted: false, lineCount, missingTest: false, misnamedFunctionNames: [] });
    }
    return testFileDebts;
}

function readSavedLedger(ledgerPath: string): SavedLedger {
    const ledgerExists = existsSync(ledgerPath);
    if (!ledgerExists)
        return { files: {}, total: undefined };
    const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
    return { files: ledger.files, total: ledger.total };
}

function shouldRemeasureSavedFile(savedPath: string, measuredFiles: Record<string, number>): boolean {
    const isMeasuredThisTurn = savedPath in measuredFiles;
    const isDotTestFile = savedPath.endsWith(".test.ts");
    const isSpecFile = savedPath.endsWith(".spec.ts");
    const isTestFile = isDotTestFile || isSpecFile;
    const isStillThere = existsSync(savedPath);
    return !isMeasuredThisTurn && !isTestFile && isStillThere;
}

function measureLedgerFiles(debts: FileDebt[], savedFiles: Record<string, number>): Record<string, number> {
    const measuredFiles: Record<string, number> = {};
    for (let i = 0; i < debts.length; i++)
        measuredFiles[debts[i].file] = debts[i].current;
    const savedFilePaths = Object.keys(savedFiles);
    for (let i = 0; i < savedFilePaths.length; i++) {
        const savedPath = savedFilePaths[i];
        if (!shouldRemeasureSavedFile(savedPath, measuredFiles))
            continue;
        const freshDebt = computeDebt(savedPath);
        if (freshDebt)
            measuredFiles[savedPath] = freshDebt.current;
    }
    return measuredFiles;
}

function collectReformattedFiles(debts: FileDebt[]): string[] {
    const reformattedFiles: string[] = [];
    for (let i = 0; i < debts.length; i++) {
        const debt = debts[i];
        if (debt.reformatted)
            reformattedFiles.push(debt.file);
    }
    return reformattedFiles;
}

function printReformatNotice(input: StopHookInput, reformattedFiles: string[]): void {
    const hasReformattedFiles = reformattedFiles.length > 0;
    if (!hasReformattedFiles)
        return;
    const additionalContext = `This hook reformatted these files to the house layout: ${reformattedFiles.join(", ")}. Do not revert that reformatting.`;
    console.log(
        JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name, additionalContext } }),
    );
}

function collectTurnDebts(input: StopHookInput): FileDebt[] {
    const files = collectEditedFiles(input);
    removeDeletedFiles(files);
    const debts = computeFileDebts(files);
    debts.push(...buildTestFileDebts(collectTestFiles(files)));
    return debts;
}

function saveLedgerIfNeeded(ledgerPath: string, ledger: { files: Record<string, number>; total: number }): void {
    const hasDebt = ledger.total > 0;
    const ledgerExists = existsSync(ledgerPath);
    const shouldSaveLedger = hasDebt || ledgerExists;
    if (shouldSaveLedger)
        writeFileSync(ledgerPath, JSON.stringify(ledger));
}

function blockTurn(blocksPath: string, chainBlocks: number, reason: string): void {
    writeFileSync(blocksPath, String(chainBlocks + 1));
    console.log(JSON.stringify({ decision: "block", reason }));
}

function checkTurnDebt(input: StopHookInput, ledgerDir: string, ledgerMaxAgeMs: number, limits: DebtLimits, chainBlocks: number): void {
    const debts = collectTurnDebts(input);
    removeOldLedgers(ledgerDir, Date.now(), ledgerMaxAgeMs);
    const ledgerPath = `${ledgerDir}/${input.session_id}.json`;
    const savedLedger = readSavedLedger(ledgerPath);
    const ledger = buildLedger(measureLedgerFiles(debts, savedLedger.files));
    const reformattedFiles = collectReformattedFiles(debts);
    const reason = blockReason(debts, ledger.total, savedLedger.total, reformattedFiles, limits);
    saveLedgerIfNeeded(ledgerPath, ledger);
    if (reason)
        blockTurn(`${ledgerDir}/${input.session_id}.blocks`, chainBlocks, reason);
    else
        printReformatNotice(input, reformattedFiles);
}

function main(): void {
    const MAX_CHAIN_BLOCKS = 3;
    const input: StopHookInput = JSON.parse(readFileSync(0, "utf8"));
    const ledgerDir = getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR");
    const ledgerMaxAgeMs = Number(getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_MAX_AGE_MS"));
    const limits = readLimits(input);
    mkdirSync(ledgerDir, { recursive: true });
    const chainBlocks = readChainBlocks(input, `${ledgerDir}/${input.session_id}.blocks`);
    const isChainExhausted = chainBlocks >= MAX_CHAIN_BLOCKS;
    if (isChainExhausted)
        process.exit(0);
    checkTurnDebt(input, ledgerDir, ledgerMaxAgeMs, limits, chainBlocks);
}

if (import.meta.main) {
    main();
}
