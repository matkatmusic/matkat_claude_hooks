import { findCommitProblem } from "./commitProof.ts";
import type { HandoffJournalEntry } from "./journalTypes.ts";
import { findTaskProblem } from "./taskProof.ts";
import { EntryKind } from "./journalEntry.ts";

export enum ProofShape {
    Commit = "commit",
    Task = "task",
    None = "none",
    Empty = "empty",
    Other = "other",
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

function findNoneProblem(kind: string): string | undefined {
    const allowedKinds: string[] = [EntryKind.Distraction, EntryKind.Blocked, EntryKind.Dropped];
    const isAllowed = allowedKinds.includes(kind);
    if (isAllowed)
        return undefined;
    return `"none" is not allowed for the kind ${kind}`;
}

export function findProblem(entry: HandoffJournalEntry, projectRoot: string, sessionId: string): string | undefined {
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
