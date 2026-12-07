#!/usr/bin/env bun
// Checks the proof of each journal entry of a handoff file.
// Use: bun checkJournalProofs.ts <handoff file> <project root> [--final]
// Exit 1: correct the listed entries and run again. After 2 rounds, or with --final, bad entries get the key notVerified.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { findMainProjectFolder, readGitOutput } from "./addJournalFromState.ts";
import type { HandoffJournalEntry, HandoffState } from "./addJournalFromState.ts";
import { EntryKind } from "./updateJournal.ts";

export enum ProofShape {
    Commit = "commit",
    Task = "task",
    None = "none",
    Empty = "empty",
    Other = "other",
}

export enum CheckResult {
    AllGood = "all good",
    NeedsCorrection = "needs correction",
    Marked = "marked",
}

export enum CommitLookup {
    Found = "found",
    Ambiguous = "ambiguous",
    Missing = "missing",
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

function findProofShape(proof: string): ProofShape {
    const commitPattern = /^[0-9a-f]{7,40}$/;
    const isCommit = commitPattern.test(proof);
    if (isCommit)
        return ProofShape.Commit;
    const word = proof.toLowerCase();
    if (word === "")
        return ProofShape.Empty;
    if (word === "none")
        return ProofShape.None;
    const isTask = /^(task |#)?\d+$/.test(word);
    if (isTask)
        return ProofShape.Task;
    return ProofShape.Other;
}

function isGitRepository(folder: string): boolean {
    const result = spawnSync("git", ["-C", folder, "rev-parse", "--git-dir"], { encoding: "utf8" });
    if (result.status === 0)
        return true;
    const isOutsideRepository = result.stderr.includes("not a git repository");
    if (isOutsideRepository)
        return false;
    throw new Error(`git rev-parse failed in ${folder}: ${result.stderr}`);
}

function listRepositoryFolders(folder: string): string[] {
    const submodules = readGitOutput(folder, ["submodule", "--quiet", "foreach", "--recursive", "pwd"]);
    const folders = [folder];
    for (const line of submodules.split("\n")) {
        if (line !== "")
            folders.push(line);
    }
    return folders;
}

function findCommitInFolder(folder: string, hash: string): CommitLookup {
    const result = spawnSync("git", ["-C", folder, "cat-file", "-e", `${hash}^{commit}`], { encoding: "utf8" });
    if (result.status === 0)
        return CommitLookup.Found;
    const isUnknownName = result.stderr.includes("Not a valid object name");
    if (!isUnknownName)
        throw new Error(`git cat-file failed in ${folder}: ${result.stderr}`);
    const isAmbiguous = result.stderr.includes("is ambiguous");
    if (isAmbiguous)
        return CommitLookup.Ambiguous;
    return CommitLookup.Missing;
}

function findCommitInFolders(folders: string[], hash: string): CommitLookup {
    let lookup = CommitLookup.Missing;
    for (const folder of folders) {
        const folderLookup = findCommitInFolder(folder, hash);
        if (folderLookup === CommitLookup.Found)
            return folderLookup;
        if (folderLookup === CommitLookup.Ambiguous)
            lookup = folderLookup;
    }
    return lookup;
}

function findCommitProblem(hash: string, projectRoot: string): string | undefined {
    const mainFolder = findMainProjectFolder(projectRoot);
    const isRepository = isGitRepository(mainFolder);
    if (!isRepository)
        return "the project is not a git repository, so no commit can be checked";
    // a submodule of a linked worktree has its own commits, so the given root is searched too
    const folders = [...listRepositoryFolders(mainFolder), ...listRepositoryFolders(projectRoot)];
    const lookup = findCommitInFolders(folders, hash);
    if (lookup === CommitLookup.Found)
        return undefined;
    if (lookup === CommitLookup.Ambiguous)
        return "this short hash matches more than one commit: write a longer hash";
    return "no commit with this hash is in the project or its checked-out submodules";
}

function readSettingsTaskListId(folder: string): string | undefined {
    const settingsPath = join(folder, ".claude", "settings.json");
    const hasSettings = existsSync(settingsPath);
    if (!hasSettings)
        return undefined;
    const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
    return settings.env?.CLAUDE_CODE_TASK_LIST_ID;
}

// Claude Code names the task list of a chat by the session id when the project sets no list.
function findTaskListId(projectRoot: string, sessionId: string): string {
    const mainFolder = findMainProjectFolder(projectRoot);
    const projectListId = readSettingsTaskListId(mainFolder);
    if (projectListId !== undefined)
        return projectListId;
    const isRepository = isGitRepository(mainFolder);
    if (!isRepository)
        return sessionId;
    // empty when the folder is not a submodule
    const superproject = readGitOutput(mainFolder, ["rev-parse", "--show-superproject-working-tree"]).trim();
    if (superproject === "")
        return sessionId;
    const superprojectListId = readSettingsTaskListId(superproject);
    if (superprojectListId === undefined)
        return sessionId;
    return superprojectListId;
}

function findConfigFolder(): string {
    const configFolder = process.env.CLAUDE_CONFIG_DIR;
    if (configFolder)
        return configFolder;
    return join(homedir(), ".claude");
}

function findTaskProblem(proof: string, projectRoot: string, sessionId: string): string | undefined {
    const taskNumber = Number(proof.match(/\d+/)![0]);
    const taskListId = findTaskListId(projectRoot, sessionId);
    const taskPath = join(findConfigFolder(), "tasks", taskListId, `${taskNumber}.json`);
    const hasTask = existsSync(taskPath);
    if (hasTask)
        return undefined;
    return `task ${taskNumber} is not in the task list "${taskListId}" (a deleted task is not there)`;
}

function findNoneProblem(kind: string): string | undefined {
    const allowedKinds: string[] = [EntryKind.Distraction, EntryKind.Blocked, EntryKind.Dropped];
    const isAllowed = allowedKinds.includes(kind);
    if (isAllowed)
        return undefined;
    return `"none" is not allowed for the kind ${kind}`;
}

function findProblem(entry: HandoffJournalEntry, projectRoot: string, sessionId: string): string | undefined {
    if (typeof entry.proof !== "string")
        return 'the entry has no "proof" key with text: add a real proof, or "none" for distraction, blocked or dropped';
    const proof = entry.proof.trim();
    const shape = findProofShape(proof);
    if (shape === ProofShape.Commit)
        return findCommitProblem(proof, projectRoot);
    if (shape === ProofShape.Task)
        return findTaskProblem(proof, projectRoot, sessionId);
    if (shape === ProofShape.None)
        return findNoneProblem(entry.kind);
    if (shape === ProofShape.Empty)
        return 'the proof is empty: write a real proof, or "none" for distraction, blocked or dropped';
    return undefined;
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
