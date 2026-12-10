#!/usr/bin/env bun
// Drops rules and mistakes that a memory file or a CLAUDE.md file already holds.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { choice, type ChoiceQuestion, type ChoiceResponse, type TypeSafeClient } from "@typesafe-ai/sdk";
import type { Item } from "./collect.ts";
import { getDropThreshold, sendQuestions, type TypesafeLog } from "./typesafeFilters.ts";

interface ItemGroup { key: string; noun: string; items: Item[] }
type AnswerMap = Record<string, ChoiceResponse>;

function getMaxKnownTrapQuestionsPerRequest(): number {
    return 3;
}

// TypeSafe refuses more than 255 criteria; one is "none"
function getMaxMemoriesPerCriteria(): number {
    return 254;
}

function readMemoryDescription(path: string): string {
    for (const line of readFileSync(path, "utf8").split("\n")) {
        const isDescription = line.startsWith("description: ");
        if (isDescription)
            return line.slice("description: ".length);
    }
    throw new Error(`Memory file has no description line: ${path}`);
}

function readMemoryDescriptions(memoryFolder: string): Record<string, string> {
    const memoryDescriptions: Record<string, string> = {};
    const hasMemory = existsSync(memoryFolder);
    if (hasMemory) {
        for (const name of readdirSync(memoryFolder).sort()) {
            const isIndex = name === "MEMORY.md";
            const isSubfolder = statSync(join(memoryFolder, name)).isDirectory();
            const isMemoryFile = !isIndex && !isSubfolder;
            if (isMemoryFile)
            // memoryCriteria[name] = readMemoryDescription(join(memoryFolder, name));
                memoryDescriptions[name] = readMemoryDescription(join(memoryFolder, name));
        }
    // ponytail: about 450 memory files at 3 questions per request pass 64k tokens again; size batches by measured tokens (task #255)
    }
    return memoryDescriptions;
}

function addMemoryQuestions(questions: Record<string, ChoiceQuestion>, group: ItemGroup, index: number, path: string, memoryDescriptions: Record<string, string>): void {
    const memoryNames = Object.keys(memoryDescriptions);
    const maxMemoriesPerCriteria = getMaxMemoriesPerCriteria();
    for (let start = 0; start < memoryNames.length; start += maxMemoriesPerCriteria) {
        const memoryCriteria: Record<string, string> = {};
        for (const memoryName of memoryNames.slice(start, start + maxMemoriesPerCriteria))
            memoryCriteria[memoryName] = memoryDescriptions[memoryName];
        memoryCriteria.none = "No memory matches this item.";
        questions[`${group.key}_${index}_memory_from_${start}`] = choice(`Which memory most closely matches this ${group.noun}: \`${path}\`?`, memoryCriteria);
    }
}

function addItemQuestions(questions: Record<string, ChoiceQuestion>, group: ItemGroup, index: number, memoryDescriptions: Record<string, string>, hasProjectClaudeMd: boolean): void {
    const path = `${group.key}[${index}].text`;
    //   questions[`${group.key}_${index}_memory`] = choice(`Which memory most closely matches this ${group.noun}: \`${path}\`?`, memoryCriteria);
    addMemoryQuestions(questions, group, index, path, memoryDescriptions);
    questions[`${group.key}_${index}_global`] = choice(`Does \`globalClaudeMd\` contain or mention what \`${path}\` describes?`, { yes: null, no: null, unsure: null });
    if (hasProjectClaudeMd)
        questions[`${group.key}_${index}_project`] = choice(`Does \`projectClaudeMd\` contain or mention what \`${path}\` describes?`, { yes: null, no: null, unsure: null });
}

function buildKnownTrapQuestions(groups: ItemGroup[], memoryDescriptions: Record<string, string>, hasProjectClaudeMd: boolean): Record<string, ChoiceQuestion> {
    const questions: Record<string, ChoiceQuestion> = {};
    for (const group of groups) {
        for (let index = 0; index < group.items.length; index++)
            addItemQuestions(questions, group, index, memoryDescriptions, hasProjectClaudeMd);
    }
    return questions;
}

function collectGroupItemTexts(groups: ItemGroup[]): string[] {
    const itemTexts: string[] = [];
    for (const group of groups) {
        for (const item of group.items)
            itemTexts.push(item.text);
    }
    return itemTexts;
}

function isAnswerYesAboveThreshold(answer: ChoiceResponse): boolean {
    return answer.choice === "yes" && answer.probabilities.yes > getDropThreshold();
}

function isItemInMemory(answers: AnswerMap, group: ItemGroup, index: number, memoryCount: number): boolean {
    let isInAnyMemory = false;
    for (let start = 0; start < memoryCount; start += getMaxMemoriesPerCriteria()) {
        const memoryAnswer = answers[`${group.key}_${index}_memory_from_${start}`];
        const isMemoryMatch = memoryAnswer.choice !== "none";
        const isMemoryConfident = memoryAnswer.probabilities[memoryAnswer.choice] > getDropThreshold();
        const isInMemory = isMemoryMatch && isMemoryConfident;
        if (isInMemory)
            isInAnyMemory = true;
    }
    return isInAnyMemory;
}

function isItemKnown(answers: AnswerMap, group: ItemGroup, index: number, memoryCount: number): boolean {
    const globalAnswer = answers[`${group.key}_${index}_global`];
    const projectAnswer = answers[`${group.key}_${index}_project`];
    const isInMemory = isItemInMemory(answers, group, index, memoryCount);
    const isInGlobal = isAnswerYesAboveThreshold(globalAnswer);
    const isInProject = projectAnswer !== undefined && isAnswerYesAboveThreshold(projectAnswer);
    return isInMemory || isInGlobal || isInProject;
}

function removeKnownItems(groups: ItemGroup[], answers: AnswerMap, memoryCount: number): { rules: Item[]; mistakes: Item[] } {
    const keptByKey: Record<string, Item[]> = { rules: [], mistakes: [] };
    for (const group of groups) {
        for (let index = 0; index < group.items.length; index++) {
            const isKnown = isItemKnown(answers, group, index, memoryCount);
            if (!isKnown)
                keptByKey[group.key].push(group.items[index]);
        }
    }
    return { rules: keptByKey.rules, mistakes: keptByKey.mistakes };
}

export async function removeKnownTraps(client: TypeSafeClient, rules: Item[], mistakes: Item[], memoryFolder: string, globalClaudeMdPath: string, projectClaudeMdPath: string, log: TypesafeLog) {
    const hasProjectClaudeMd = existsSync(projectClaudeMdPath);
    const memoryDescriptions = readMemoryDescriptions(memoryFolder);
    const state: Record<string, unknown> = { rules, mistakes, globalClaudeMd: readFileSync(globalClaudeMdPath, "utf8") };
    if (hasProjectClaudeMd)
        state.projectClaudeMd = readFileSync(projectClaudeMdPath, "utf8");
    const groups = [
        { key: "rules", noun: "rule", items: rules },
        { key: "mistakes", noun: "mistake", items: mistakes },
    ];
    const questions = buildKnownTrapQuestions(groups, memoryDescriptions, hasProjectClaudeMd);
    const answers = await sendQuestions(client, "known-traps", state, questions, collectGroupItemTexts(groups), getMaxKnownTrapQuestionsPerRequest(), log);
    return removeKnownItems(groups, answers, Object.keys(memoryDescriptions).length);
}

function main(): void {
    process.stderr.write("removeKnownTraps.ts has no command line use\n");
}

if (import.meta.main) {
    main();
}
