#!/usr/bin/env bun
// Reads every .json file in <root>/.idleState and prints the open-work lists as one JSON object.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

export interface Item { text: string; file: string; sessionId?: string }

function findItemWithText(list: Item[], text: string): Item | undefined {
    for (const item of list) {
        const isSameText = item.text === text;
        if (isSameText)
            return item;
    }
    return undefined;
}

function pushItems(list: Item[], texts: string[], file: string, sessionId?: string): void {
    for (const text of texts) {
        const existing = findItemWithText(list, text);
        if (existing) {
            existing.file = file;
            existing.sessionId = sessionId;
        }
        else
            list.push({ text, file, sessionId });
    }
}

interface StateLists { sessionId?: string; not_done: string[]; actions: string[]; questions: string[]; rules: string[]; mistakes: string[] }

interface StateFile {
    version?: number;
    sessionId?: string;
    not_done: string[];
    nextSteps: { actions: string[]; questions: string[] };
    traps: { rules: string[]; mistakes: string[] };
}

function parseVersion1State(state: StateFile): StateLists {
    return {
        sessionId: state.sessionId,
        not_done: state.not_done,
        actions: state.nextSteps.actions,
        questions: state.nextSteps.questions,
        rules: state.traps.rules,
        mistakes: state.traps.mistakes,
    };
}

function parseVersion2State(state: StateFile): StateLists {
    return {
        sessionId: state.sessionId,
        not_done: state.not_done,
        actions: state.nextSteps.actions,
        questions: state.nextSteps.questions,
        rules: state.traps.rules,
        mistakes: state.traps.mistakes,
    };
}

interface CollectedLists { not_done: Item[]; actions: Item[]; questions: Item[]; rules: Item[]; mistakes: Item[]; files: string[] }

function parseStateFile(path: string): StateLists {
    const fileState: StateFile = JSON.parse(readFileSync(path, "utf8"));
    const isVersion1 = fileState.version === undefined;
    if (isVersion1)
        return parseVersion1State(fileState);
    const isVersion2 = fileState.version === 2;
    if (isVersion2)
        return parseVersion2State(fileState);
    throw new Error(`Unknown state file version ${fileState.version} in ${path}`);
}

function addStateToLists(lists: CollectedLists, state: StateLists, file: string): void {
    lists.files.push(file);
    pushItems(lists.not_done, state.not_done, file, state.sessionId);
    pushItems(lists.actions, state.actions, file, state.sessionId);
    pushItems(lists.questions, state.questions, file, state.sessionId);
    pushItems(lists.rules, state.rules, file, state.sessionId);
    pushItems(lists.mistakes, state.mistakes, file, state.sessionId);
}

export function collectLists(root: string): CollectedLists {
    const folder = join(root, ".idleState");
    const names = readdirSync(folder).sort();
    const lists: CollectedLists = { not_done: [], actions: [], questions: [], rules: [], mistakes: [], files: [] };
    for (const name of names) {
        const isJson = name.endsWith(".json");
        if (!isJson)
            continue;
        const state = parseStateFile(join(folder, name));
        addStateToLists(lists, state, basename(name, ".json"));
    }
    return lists;
}

export function getProjectFolderName(root: string): string {
    return root.replace(/[^a-zA-Z0-9]/g, "-");
}

function main() {
    console.log(JSON.stringify(collectLists(process.argv[2])));
}

if (import.meta.main) {
    main();
}
