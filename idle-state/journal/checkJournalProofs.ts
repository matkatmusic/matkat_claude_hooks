#!/usr/bin/env bun
// Use: bun checkJournalProofs.ts <handoff file> <project root> [--final]. Exit 1: fix entries. Round 3 or --final marks bad ones.
import { readFileSync, writeFileSync } from "node:fs";
import type { HandoffJournalEntry, HandoffState } from "./journalTypes.ts";
import { findProblem } from "./proofProblem.ts";

export enum CheckResult {
    AllGood = "all good",
    NeedsCorrection = "needs correction",
    Marked = "marked",
}

export interface CheckedEntry extends HandoffJournalEntry {
    notVerified?: string;
}

export interface CheckedState extends HandoffState {
    journal?: CheckedEntry[];
    proofCorrectionRounds?: number;
}

interface BadEntry {
    number: number;
    entry: CheckedEntry;
    reason: string;
}

function getCorrectionRoundLimit(): number {
    return 2;
}

function writeState(handoffPath: string, state: CheckedState): void {
    writeFileSync(handoffPath, JSON.stringify(state, null, 2) + "\n");
}

// A good entry loses the mark of an earlier run.
function findBadEntries(journal: CheckedEntry[], projectRoot: string, sessionId: string): BadEntry[] {
    const badEntries: BadEntry[] = [];
    for (const [index, entry] of journal.entries()) {
        const reason = findProblem(entry, projectRoot, sessionId);
        if (reason === undefined) {
            delete entry.notVerified;
            continue;
        }
        badEntries.push({ number: index + 1, entry, reason });
    }
    return badEntries;
}

function printBadEntries(badEntries: BadEntry[]): void {
    for (const bad of badEntries) {
        console.log(`journal entry ${bad.number} is not good`);
        console.log(`  sentence: ${bad.entry.sentence}`);
        console.log(`  proof: ${bad.entry.proof}`);
        console.log(`  reason: ${bad.reason}`);
    }
    console.log('A valid proof is one of: a commit hash (7 to 40 characters); "task N" for a task that is in the task list now (a deleted task fails); a file name; "none", only for the kinds distraction, blocked and dropped.');
}

function isCorrectionRoundLeft(state: CheckedState, isFinal: boolean): boolean {
    if (isFinal)
        return false;
    const roundsUsed = state.proofCorrectionRounds ?? 0;
    return roundsUsed < getCorrectionRoundLimit();
}

function storeCorrectionRound(handoffPath: string, state: CheckedState): CheckResult {
    state.proofCorrectionRounds = (state.proofCorrectionRounds ?? 0) + 1;
    writeState(handoffPath, state);
    console.log(`correction round ${state.proofCorrectionRounds} of ${getCorrectionRoundLimit()}: correct these entries in the handoff file, then run this command again`);
    return CheckResult.NeedsCorrection;
}

function markBadEntries(handoffPath: string, state: CheckedState, badEntries: BadEntry[]): CheckResult {
    for (const bad of badEntries)
        bad.entry.notVerified = bad.reason;
    writeState(handoffPath, state);
    console.log("these entries are now marked as not verified in the handoff file");
    return CheckResult.Marked;
}

function storeAllGood(handoffPath: string, state: CheckedState): CheckResult {
    writeState(handoffPath, state);
    console.log("all journal proofs are good");
    return CheckResult.AllGood;
}

export function validateJournalProofs(handoffPath: string, projectRoot: string, isFinal: boolean): CheckResult {
    const state: CheckedState = JSON.parse(readFileSync(handoffPath, "utf8"));
    if (state.journal === undefined)
        throw new Error(`the handoff file has no journal key: session ${state.sessionId}`);
    const badEntries = findBadEntries(state.journal, projectRoot, state.sessionId);
    if (badEntries.length === 0)
        return storeAllGood(handoffPath, state);
    printBadEntries(badEntries);
    const hasRoundLeft = isCorrectionRoundLeft(state, isFinal);
    if (hasRoundLeft)
        return storeCorrectionRound(handoffPath, state);
    return markBadEntries(handoffPath, state, badEntries);
}

function main(): void {
    const result = validateJournalProofs(process.argv[2]!, process.argv[3]!, process.argv[4] === "--final");
    if (result === CheckResult.NeedsCorrection)
        process.exitCode = 1;
}

if (import.meta.main)
    main();
