#!/usr/bin/env bun
// Claude Code subagent status line. Docs: code.claude.com/docs/en/statusline#subagent-status-lines
import { readFileSync } from "node:fs";
import { formatTokens, formatOrDash, getStatusColors } from "./status.ts";
import { getEffortAbbreviation, formatModelName, formatShortModelName } from "./statusShared.ts";

interface SubagentTask {
    id: string;
    name?: string;
    description: string;
    startTime: number;
    model?: string;
    tokenCount: number;
}

function formatSubagentModel(id: string): string {
    return formatShortModelName(formatModelName(id));
}

function formatSubagentEffort(level: string): string {
    return getEffortAbbreviation()[level as keyof ReturnType<typeof getEffortAbbreviation>];
}

function formatSubagentModelOrError(modelId: string | undefined): string {
    const { RED, RESET } = getStatusColors();
    let model = "";
    try {
        model = formatOrDash(modelId, formatSubagentModel);
    }
    catch (error) {
        model = `${RED}${(error as Error).message}${RESET}`;
    }
    return model;
}

function readRecordedEffort(transcript: string): string | undefined {
    const effortStart = transcript.lastIndexOf('"effort":"');
    const effortIsRecorded = effortStart !== -1;
    const effortValueStart = effortStart + '"effort":"'.length;
    return effortIsRecorded ? transcript.slice(effortValueStart, transcript.indexOf('"', effortValueStart)) : undefined;
}

function formatSubagentRow(task: SubagentTask, subagentsDir: string): string {
    const { CYAN, RESET } = getStatusColors();
    const model = formatSubagentModelOrError(task.model);
    const transcript = readFileSync(`${subagentsDir}/agent-${task.id}.jsonl`, "utf8");
    const effort = formatOrDash(readRecordedEffort(transcript), formatSubagentEffort);
    const agentType = JSON.parse(readFileSync(`${subagentsDir}/agent-${task.id}.meta.json`, "utf8")).agentType;
    const name = task.name ?? agentType;
    const secondsRunning = Math.floor((Date.now() - task.startTime) / 1000);
    const timeRunning = `${Math.floor(secondsRunning / 60)}:${String(secondsRunning % 60).padStart(2, "0")}`;
    const content = `${CYAN}[${model}:${effort}]${RESET} ${name} · ${task.description} · ${timeRunning} · ${formatTokens(task.tokenCount)}`;
    return JSON.stringify({ id: task.id, content });
}

function main(): void {
    const input: { transcript_path: string; tasks: SubagentTask[] } = JSON.parse(readFileSync(0, "utf8"));
    const subagentsDir = `${input.transcript_path.replace(".jsonl", "")}/subagents`;
    for (const task of input.tasks)
        console.log(formatSubagentRow(task, subagentsDir));
}

if (import.meta.main) {
    main();
}
