#!/usr/bin/env bun
// Sets isCommitted on each done item of <root>/.idleState/<file>.json from git, then writes the file back.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { setDoneItemCommittedFromGit, type DoneItem } from "./setCommittedFromGitFolders.ts";
import { collectToolCalls, getTranscriptPath, listTaskNumbers, type TaskNumbers } from "./setCommittedFromGitTasks.ts";

interface IdleState extends Partial<TaskNumbers> {
    sessionId: string;
    done: DoneItem[];
}

function setTaskNumbersFromTranscript(state: IdleState): void {
    const transcriptText = readFileSync(getTranscriptPath(state.sessionId), "utf8");
    const toolCalls = collectToolCalls(transcriptText);
    const taskNumbers = listTaskNumbers(toolCalls);
    state.createdTasks = taskNumbers.createdTasks;
    state.finishedTasks = taskNumbers.finishedTasks;
}

export function setCommittedFromGit(statePath: string): void {
    const root = dirname(dirname(resolve(statePath)));
    const state: IdleState = JSON.parse(readFileSync(statePath, "utf8"));
    for (const doneItem of state.done)
        setDoneItemCommittedFromGit(root, doneItem);
    setTaskNumbersFromTranscript(state);
    writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
}

function main(): void {
    setCommittedFromGit(process.argv[2]);
}

if (import.meta.main)
    main();
