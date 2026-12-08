#!/usr/bin/env bun
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { getSetting } from "../shared/settings.ts";
import { findNeedsBuildingLines, NEEDS_BUILDING_PHRASES } from "./needsBuildingLines.ts";
// Stop hook: blocks when the reply names work still to build that isn't on the task list.

function joinTextBlocks(entry: any): string {
    const blocks = Array.isArray(entry.message?.content) ? entry.message.content : [];
    let text = "";
    for (const block of blocks) {
        if (block.type === "text")
            text += block.text;
    }
    return text;
}

export function getLastAssistantText(transcript: string): string {
    const lines = transcript.split("\n");
    for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i])
            continue;
        const entry = JSON.parse(lines[i]);
        if (entry.type !== "assistant")
            continue;
        return joinTextBlocks(entry);
    }
    return "";
}

export function getOpenTaskSubjects(dir: string): string[] {
    const isDirPresent = existsSync(dir);
    if (!isDirPresent)
        return [];
    const subjects: string[] = [];
    for (const name of readdirSync(dir)) {
        const isJsonFile = name.endsWith(".json");
        if (!isJsonFile)
            continue;
        const task = JSON.parse(readFileSync(`${dir}/${name}`, "utf8"));
        if (task.status !== "completed")
            subjects.push(task.subject);
    }
    return subjects;
}

function getStopWords(): Set<string> {
    return new Set([
        "about", "after", "again", "also", "because", "before", "being", "could", "doing", "each",
        "every", "from", "have", "having", "into", "just", "more", "most", "other", "should",
        "still", "than", "that", "their", "them", "then", "there", "these", "they", "this",
        "those", "through", "under", "until", "were", "what", "when", "where", "which", "while",
        "will", "with", "without", "would", "needs", "needed", "need", "built", "building", "build",
    ]);
}

function isStrippableSuffix(stem: string, suffix: string): boolean {
    const isLongEnough = stem.length - suffix.length >= 3;
    const isSuffixed = stem.endsWith(suffix);
    const isDoubleS = suffix === "s" && stem.endsWith("ss");
    const isStrippable = isSuffixed && isLongEnough;
    return isStrippable && !isDoubleS;
}

function getWordStem(word: string): string {
    const stemSuffixes = ["ing", "ed", "es", "s"];
    let stem = word;
    for (const suffix of stemSuffixes) {
        if (isStrippableSuffix(stem, suffix)) {
            stem = stem.slice(0, stem.length - suffix.length);
            break;
        }
    }
    const hasTrailingE = stem.endsWith("e") && stem.length > 3;
    return hasTrailingE ? stem.slice(0, stem.length - 1) : stem;
}

function removeNeedsBuildingPhrases(text: string): string {
    let lowered = text.toLowerCase();
    for (const phrase of NEEDS_BUILDING_PHRASES)
        lowered = lowered.split(phrase).join(" ");
    return lowered;
}

function getContentStems(text: string, minimumWordLength: number): string[] {
    const pieces = removeNeedsBuildingPhrases(text).split(/[^a-z]+/);
    const stopWords = getStopWords();
    const stems: string[] = [];
    for (const piece of pieces) {
        const isLongEnough = piece.length >= minimumWordLength;
        const isStopWord = stopWords.has(piece);
        const isContentWord = isLongEnough && !isStopWord;
        if (isContentWord)
            stems.push(getWordStem(piece));
    }
    return stems;
}

function countSharedStems(lineStems: Set<string>, subjectStems: Set<string>): number {
    let sharedCount = 0;
    for (const lineStem of lineStems) {
        const isShared = subjectStems.has(lineStem);
        if (isShared)
            sharedCount++;
    }
    return sharedCount;
}

export function isListed(line: string, subjects: string[], minimumWordLength: number, minimumSharedWords: number): boolean {
    const minimumLineShareRatio = 0.5;
    const lineStems = new Set(getContentStems(line, minimumWordLength));
    for (const subject of subjects) {
        const subjectStems = new Set(getContentStems(subject, minimumWordLength));
        const sharedCount = countSharedStems(lineStems, subjectStems);
        const shareRatio = sharedCount / lineStems.size;
        const isEnoughShared = sharedCount >= minimumSharedWords;
        const isEnoughRatio = shareRatio >= minimumLineShareRatio;
        const isMatch = isEnoughShared && isEnoughRatio;
        if (isMatch)
            return true;
    }
    return false;
}

function getUnlistedLines(input: { settings?: Record<string, string>; session_id?: string }, lines: string[]): string[] {
    const taskListId = process.env.CLAUDE_CODE_TASK_LIST_ID ?? input.session_id;
    const subjects = getOpenTaskSubjects(`${getSetting(input, "CLAUDE_HOOKS_TASKS_DIR")}/${taskListId}`);
    const minimumWordLength = Number(getSetting(input, "CLAUDE_HOOKS_UNLISTED_MIN_WORD_LENGTH"));
    const minimumSharedWords = Number(getSetting(input, "CLAUDE_HOOKS_UNLISTED_MIN_SHARED_WORDS"));
    const unlisted: string[] = [];
    for (const line of lines) {
        const isLineListed = isListed(line, subjects, minimumWordLength, minimumSharedWords);
        if (!isLineListed)
            unlisted.push(line);
    }
    return unlisted;
}

function buildBlockReason(unlisted: string[]): string {
    let bulletedList = "";
    for (const line of unlisted)
        bulletedList += `\n- ${line}`;
    return `These items are not on the task list. Add each with TaskCreate, then end the turn:${bulletedList}`;
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    if (input.stop_hook_active)
        process.exit(0);
    const message = input.last_assistant_message ?? "";
    const lines = findNeedsBuildingLines(message);
    if (lines.length === 0)
        process.exit(0);
    const unlisted = getUnlistedLines(input, lines);
    if (unlisted.length === 0)
        process.exit(0);
    const reason = buildBlockReason(unlisted);
    console.log(JSON.stringify({ decision: "block", reason }));
}

if (import.meta.main) {
    main();
}
