// test-helpers
import { readFileSync, writeFileSync } from "node:fs";
import { createEntry, createHandoff } from "./proofTestHelpers.ts";

export function readHandoff(handoffPath: string) {
    return JSON.parse(readFileSync(handoffPath, "utf8"));
}

export function setProof(handoffPath: string, entryIndex: number, proof: string): void {
    const state = readHandoff(handoffPath);
    state.journal[entryIndex].proof = proof;
    writeFileSync(handoffPath, JSON.stringify(state));
}

// entry 1 is good (a file name), entry 2 is bad ("none" for finished work)
export function createHandoffWithOneBadEntry(): string {
    return createHandoff([createEntry("a.ts"), createEntry("none")]);
}
