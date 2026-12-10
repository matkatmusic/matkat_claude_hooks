#!/usr/bin/env bun
// Runs the TypeSafe questions that drop items that a completed task covers.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { choice, type ChoiceQuestion, type ChoiceResponse, type TypeSafeClient } from "@typesafe-ai/sdk";
import type { Item } from "./collect.ts";
import { collectItemTexts, getDropThreshold, getMaxQuestionsPerRequest, sendQuestions, type AnswerMap, type TypesafeLog } from "./typesafeFilters.ts";

interface CompletedTask { subject: string; description: string }
interface BestTask { name: string; probability: number }
interface DoneQuestions { bestTasks: Record<string, CompletedTask>; doneQuestions: Record<string, ChoiceQuestion> }

// ponytail: each question holds every completed task; about 600 completed tasks at 3 per request pass 64k tokens again (task #255)
function getMaxCompletedQuestionsPerRequest(): number {
    return 3;
}

// TypeSafe refuses more than 255 criteria; one is "none"
function getMaxTasksPerCriteria(): number {
    return 254;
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

function main(): void {
    process.stderr.write("typesafeFiltersCompleted.ts has no command line use\n");
}

if (import.meta.main) {
    main();
}
