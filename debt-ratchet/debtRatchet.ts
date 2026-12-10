#!/usr/bin/env bun
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { getSetting, readSettings, isEnabled, getDispatcherDirectory } from "../shared/settings.ts";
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

// Subagents share the session_id of the parent chat, so each one needs files of its own.
function getLedgerName(input: StopHookInput): string {
    const isSubagentStop = input.hook_event_name === "SubagentStop";
    if (!isSubagentStop)
        return input.session_id;
    const agentId = input.agent_id;
    if (agentId === undefined)
        throw new Error("The SubagentStop input has no agent_id");
    return agentId;
}

function reportTurnDebt(input: StopHookInput, ledgerDir: string, ledgerMaxAgeMs: number, limits: DebtLimits, chainBlocks: number): void {
    const debts = collectTurnDebts(input);
    removeOldLedgers(ledgerDir, Date.now(), ledgerMaxAgeMs);
    const ledgerPath = `${ledgerDir}/${getLedgerName(input)}.json`;
    const savedLedger = readSavedLedger(ledgerPath);
    const ledger = buildLedger(measureLedgerFiles(debts, savedLedger.files));
    const reformattedFiles = collectReformattedFiles(debts);
    const reason = blockReason(debts, ledger.total, savedLedger.total, reformattedFiles, limits);
    saveLedgerIfNeeded(ledgerPath, ledger);
    if (reason)
        blockTurn(`${ledgerDir}/${getLedgerName(input)}.blocks`, chainBlocks, reason);
    else
        printReformatNotice(input, reformattedFiles);
}

// With WorkflowAgentsOnly on, a missing path reads as "undefined": the subagent is skipped.
export function isSkippedSubagent(input: StopHookInput, dispatcherDir = getDispatcherDirectory()): boolean {
    const isSubagentStop = input.hook_event_name === "SubagentStop";
    if (!isSubagentStop)
        return false;
    const isWorkflowAgentsOnly = isEnabled(readSettings(dispatcherDir), "debtRatchet", "WorkflowAgentsOnly");
    if (!isWorkflowAgentsOnly)
        return false;
    return !String(input.agent_transcript_path).includes("/subagents/workflows/");
}

function stopHookForOtherSubagents(input: StopHookInput): void {
    const isSkipped = isSkippedSubagent(input);
    if (isSkipped)
        process.exit(0);
}

function main(): void {
    const MAX_CHAIN_BLOCKS = 3;
    const input: StopHookInput = JSON.parse(readFileSync(0, "utf8"));
    stopHookForOtherSubagents(input);
    const ledgerDir = getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR");
    const ledgerMaxAgeMs = Number(getSetting(input, "CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_MAX_AGE_MS"));
    const limits = readLimits(input);
    mkdirSync(ledgerDir, { recursive: true });
    const chainBlocks = readChainBlocks(input, `${ledgerDir}/${getLedgerName(input)}.blocks`);
    const isChainExhausted = chainBlocks >= MAX_CHAIN_BLOCKS;
    if (isChainExhausted)
        process.exit(0);
    reportTurnDebt(input, ledgerDir, ledgerMaxAgeMs, limits, chainBlocks);
}

if (import.meta.main) {
    main();
}
