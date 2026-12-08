#!/usr/bin/env bun
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { getSetting } from "../shared/settings.ts";
import { buildLedger, type DebtLimits, type FileDebt } from "./debtCompute.ts";
import { blockReason } from "./debtComputeBlockReason.ts";
import { readSavedLedger, measureLedgerFiles, saveLedgerIfNeeded } from "./debtRatchetLedger.ts";
import { removeOldLedgers } from "./debtRatchetLedgerCleanup.ts";
import { collectTurnDebts, type StopHookInput } from "./debtRatchetTurnDebts.ts";
// Stop hook: blocks the turn if its edits raised eslint violation counts above the HEAD baseline.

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

function blockTurn(blocksPath: string, chainBlocks: number, reason: string): void {
    writeFileSync(blocksPath, String(chainBlocks + 1));
    console.log(JSON.stringify({ decision: "block", reason }));
}

function reportTurnDebt(input: StopHookInput, ledgerDir: string, ledgerMaxAgeMs: number, limits: DebtLimits, chainBlocks: number): void {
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
    reportTurnDebt(input, ledgerDir, ledgerMaxAgeMs, limits, chainBlocks);
}

if (import.meta.main) {
    main();
}
