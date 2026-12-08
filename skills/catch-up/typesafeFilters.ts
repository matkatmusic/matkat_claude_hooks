#!/usr/bin/env bun
// Runs the TypeSafe questions that merge items and drop items that a completed task covers.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { choice, type ChoiceQuestion, type ChoiceResponse, type EntryType, type TypeSafeClient } from "@typesafe-ai/sdk";
import type { Item } from "./collect.ts";
import { buildStamp } from "./writeMerged.ts";

type AnswerMap = Record<string, ChoiceResponse>;
interface LogEntry { step: string; itemTexts: string[]; answers: AnswerMap }
export type TypesafeLog = LogEntry[];
interface CompletedTask { subject: string; description: string }
interface PairQuestions { questions: Record<string, ChoiceQuestion>; pairs: { name: string; older: number }[]; olderDuplicates: Set<number> }
interface BestTask { name: string; probability: number }
interface DoneQuestions { bestTasks: Record<string, CompletedTask>; doneQuestions: Record<string, ChoiceQuestion> }

// ponytail: placeholder until test runs show real confidence values
export function getDropThreshold(): number {
    return 0.5;
}

// ponytail: no documented max, raise if the service allows
function getMaxQuestionsPerRequest(): number {
    return 100;
}

// ponytail: each question holds every completed task; about 600 completed tasks at 3 per request pass 64k tokens again (task #255)
function getMaxCompletedQuestionsPerRequest(): number {
    return 3;
}

// TypeSafe refuses more than 255 criteria; one is "none"
function getMaxTasksPerCriteria(): number {
    return 254;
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

function collectItemTexts(items: Item[]): string[] {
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

function compareTaskFileNumbers(a: string, b: string): number {
    return parseInt(a) - parseInt(b);
}

function listTaskJsonFileNames(tasksFolder: string): string[] {
    const jsonNames: string[] = [];
    for (const name of readdirSync(tasksFolder)) {
        const isJson = name.endsWith(".json");
        if (isJson)
            jsonNames.push(name);
    }
    jsonNames.sort(compareTaskFileNumbers);
    return jsonNames;
}

function readCompletedTasks(tasksFolder: string): Record<string, CompletedTask> {
    const completedTasks: Record<string, CompletedTask> = {};
    for (const name of listTaskJsonFileNames(tasksFolder)) {
    //   continue;
        const task = JSON.parse(readFileSync(join(tasksFolder, name), "utf8"));
        const isCompleted = task.status === "completed";
        if (isCompleted)
            completedTasks[`task_${task.id}`] = { subject: task.subject, description: task.description };
    }
    return completedTasks;
}

function buildCompletedQuestions(items: Item[], completedTasks: Record<string, CompletedTask>): Record<string, ChoiceQuestion> {
    const taskNames = Object.keys(completedTasks);
    const maxTasksPerCriteria = getMaxTasksPerCriteria();
    const questions: Record<string, ChoiceQuestion> = {};
    for (let start = 0; start < taskNames.length; start += maxTasksPerCriteria) {
        const criteria: Record<string, string> = {};
        for (const taskName of taskNames.slice(start, start + maxTasksPerCriteria))
            criteria[taskName] = completedTasks[taskName].subject;
        criteria.none = "No completed task matches this item.";
        for (let index = 0; index < items.length; index++)
            questions[`item_${index}_from_${start}`] = choice(`Which completed task-list entry does the item ${JSON.stringify(items[index].text)} most closely match?`, criteria);
    }
    return questions;
}

function updateBestTask(bestTask: BestTask, answer: ChoiceResponse): void {
    for (const key of Object.keys(answer.probabilities)) {
        const isNone = key === "none";
        const isHigher = answer.probabilities[key] > bestTask.probability;
        const isNewBest = !isNone && isHigher;
        if (isNewBest) {
            bestTask.name = key;
            bestTask.probability = answer.probabilities[key];
        }
    }
}

function findBestTaskName(answers: AnswerMap, index: number, taskCount: number): string {
    const bestTask: BestTask = { name: "", probability: -1 };
    for (let start = 0; start < taskCount; start += getMaxTasksPerCriteria())
        updateBestTask(bestTask, answers[`item_${index}_from_${start}`]);
    return bestTask.name;
}

function buildDoneQuestions(items: Item[], answers: AnswerMap, completedTasks: Record<string, CompletedTask>): DoneQuestions {
    const taskCount = Object.keys(completedTasks).length;
    const done: DoneQuestions = { bestTasks: {}, doneQuestions: {} };
    for (let index = 0; index < items.length; index++) {
        const bestTaskName = findBestTaskName(answers, index, taskCount);
        const hasBestTask = bestTaskName !== "";
        if (hasBestTask) {
            done.bestTasks[bestTaskName] = completedTasks[bestTaskName];
            done.doneQuestions[`done_${index}`] = choice(`Does the completed task \`tasks.${bestTaskName}\` cover the item ${JSON.stringify(items[index].text)}, so the item needs no more work?`, { yes: null, no: null });
        }
    }
    return done;
}

function removeDoneItems(items: Item[], doneAnswers: AnswerMap): Item[] {
    const kept: Item[] = [];
    for (let index = 0; index < items.length; index++) {
        const doneAnswer = doneAnswers[`done_${index}`];
        const isDone = doneAnswer !== undefined && doneAnswer.probabilities.yes > getDropThreshold();
        if (!isDone)
            kept.push(items[index]);
    }
    return kept;
}

export async function removeCompletedItems(client: TypeSafeClient, items: Item[], tasksFolder: string, listName: string, log: TypesafeLog): Promise<Item[]> {
    const completedTasks = readCompletedTasks(tasksFolder);
    const questions = buildCompletedQuestions(items, completedTasks);
    const itemTexts = collectItemTexts(items);
    const answers = await sendQuestions(client, `completed:${listName}`, { items }, questions, itemTexts, getMaxCompletedQuestionsPerRequest(), log);
    const done = buildDoneQuestions(items, answers, completedTasks);
    const doneAnswers = await sendQuestions(client, `completed-check:${listName}`, { items, tasks: done.bestTasks }, done.doneQuestions, itemTexts, getMaxQuestionsPerRequest(), log);
    return removeDoneItems(items, doneAnswers);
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
