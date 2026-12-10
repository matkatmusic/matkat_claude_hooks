#!/usr/bin/env bun
// Runs the TypeSafe questions that merge items, and holds the send and log code that the other filters use.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { choice, type ChoiceQuestion, type ChoiceResponse, type EntryType, type TypeSafeClient } from "@typesafe-ai/sdk";
import type { Item } from "./collect.ts";
import { buildStamp } from "./writeMerged.ts";

export type AnswerMap = Record<string, ChoiceResponse>;
interface LogEntry { step: string; itemTexts: string[]; answers: AnswerMap }
export type TypesafeLog = LogEntry[];
interface PairQuestions { questions: Record<string, ChoiceQuestion>; pairs: { name: string; older: number }[]; olderDuplicates: Set<number> }

// ponytail: placeholder until test runs show real confidence values
export function getDropThreshold(): number {
    return 0.5;
}

// ponytail: no documented max, raise if the service allows
export function getMaxQuestionsPerRequest(): number {
    return 100;
}

export async function sendQuestions(client: TypeSafeClient, step: string, state: object, questions: Record<string, ChoiceQuestion>, itemTexts: string[], batchSize: number, log: TypesafeLog): Promise<AnswerMap> {
    const names = Object.keys(questions);
    const allAnswers: AnswerMap = {};
    for (let start = 0; start < names.length; start += batchSize) {
        const batch: Record<string, ChoiceQuestion> = {};
        for (const name of names.slice(start, start + batchSize))
            batch[name] = questions[name];
        const response = await client.systemOne({ state: state as EntryType, questions: batch });
        const answers = response.answers as AnswerMap;
        Object.assign(allAnswers, answers);
        log.push({ step, itemTexts, answers });
    }
    return allAnswers;
}

export function collectItemTexts(items: Item[]): string[] {
    const itemTexts: string[] = [];
    for (const item of items)
        itemTexts.push(item.text);
    return itemTexts;
}

function addPairQuestions(items: Item[], older: number, pairQuestions: PairQuestions): void {
    for (let newer = older + 1; newer < items.length; newer++) {
        // ponytail: exact match after stripping "Task " only; widen when the log shows another prefix
        const olderText = items[older].text.replace(/^Task /, "");
        const newerText = items[newer].text.replace(/^Task /, "");
        const isSameAfterStrippingPrefix = olderText === newerText;
        if (isSameAfterStrippingPrefix) {
            pairQuestions.olderDuplicates.add(older);
            continue;
        }
        const name = `pair_${older}_${newer}`;
        pairQuestions.questions[name] = choice(`Do \`items[${older}].text\` and \`items[${newer}].text\` say the same thing using different words?`, { yes: null, no: null, unclear: null });
        pairQuestions.pairs.push({ name, older });
    }
}

function buildPairQuestions(items: Item[]): PairQuestions {
    const pairQuestions: PairQuestions = { questions: {}, pairs: [], olderDuplicates: new Set<number>() };
    for (let older = 0; older < items.length; older++)
        addPairQuestions(items, older, pairQuestions);
    return pairQuestions;
}

function removeOlderDuplicates(items: Item[], olderDuplicates: Set<number>): Item[] {
    const kept: Item[] = [];
    for (let index = 0; index < items.length; index++) {
        const isOlderDuplicate = olderDuplicates.has(index);
        if (!isOlderDuplicate)
            kept.push(items[index]);
    }
    return kept;
}

export async function mergeSameMeaningItems(client: TypeSafeClient, items: Item[], listName: string, log: TypesafeLog): Promise<Item[]> {
    const pairQuestions = buildPairQuestions(items);
    const itemTexts = collectItemTexts(items);
    const answers = await sendQuestions(client, `merge:${listName}`, { items }, pairQuestions.questions, itemTexts, getMaxQuestionsPerRequest(), log);
    for (const pair of pairQuestions.pairs) {
        const isSameThing = answers[pair.name].choice === "yes";
        if (isSameThing)
            pairQuestions.olderDuplicates.add(pair.older);
    }
    return removeOlderDuplicates(items, pairQuestions.olderDuplicates);
}

export function writeTypesafeLog(root: string, log: TypesafeLog, now: Date): void {
    const archive = join(root, ".idleState", "archive");
    mkdirSync(archive, { recursive: true });
    writeFileSync(join(archive, `${buildStamp(now)}-typesafe.json`), JSON.stringify(log, null, 2));
}

function main(): void {
    process.stderr.write("typesafeFilters.ts has no command line use\n");
}

if (import.meta.main) {
    main();
}
