import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { loadPrompt, getNewPromptCommit, getNewPromptOverride, getOldPromptCommit } from "./replayCheckerPrompts.ts";
import { executePass, writeLogLine, writeTokenTotals } from "./replayCheckerPass.ts";
import type { PassRecord, ReplayContext, Sample } from "./replayCheckerPass.ts";
import { buildRunPlan } from "./replayCheckerPlan.ts";
import type { RunPlan } from "./replayCheckerPlan.ts";

/*
*   Usage by model:
*        claude-opus-5-5:  2.6k input, 24.3k output, 6.3m cache read, 209.2k cache write ($3.43)
*       claude-sonnet-5-5:  16.7k input, 24.9k output, 2.2m cache read, 164.1k cache write ($0.92)
*       claude-haiku-5-5:  247 input, 2.8k output, 141.1k cache read, 33.5k cache write ($0.0070)
*/

interface ResultsPayload {
    startedAt: string;
    finishedAt: string;
    all: PassRecord[];
    rows: string[];
}

function createReplayContext(): ReplayContext {
    const hasNewPromptOverride = getNewPromptOverride() !== "";
    const newPrompt = hasNewPromptOverride ? getNewPromptOverride() : loadPrompt(getNewPromptCommit());
    return {
        dir: import.meta.dirname,
        hasNewPromptOverride,
        logFilePath: "",
        tokenTotals: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
        prompts: { OLD: loadPrompt(getOldPromptCommit()), NEW: newPrompt },
    };
}

function readSamples(context: ReplayContext): Sample[] {
    return JSON.parse(readFileSync(`${context.dir}/samples.json`, "utf8"));
}

function initLogFile(context: ReplayContext, startedAt: string): string {
    const resultsDir = `${context.dir}/results`;
    mkdirSync(resultsDir, { recursive: true });
    const timestamp = startedAt.slice(0, 19).replaceAll(":", "-");
    context.logFilePath = `${resultsDir}/${timestamp}.log`;
    writeLogLine(context, `old prompt: ${getOldPromptCommit()}`);
    const newPromptLabel = context.hasNewPromptOverride ? "NEW_PROMPT_OVERRIDE" : getNewPromptCommit();
    writeLogLine(context, `new prompt: ${newPromptLabel}`);
    return `${resultsDir}/${timestamp}.json`;
}

function executeAllPasses(context: ReplayContext, plan: RunPlan): PassRecord[] {
    const all: PassRecord[] = [];
    for (const version of plan.versionsToRun) {
        for (const s of plan.samplesToRun) {
            for (let run = 1; run <= plan.runsPerSample; run++) {
                const record = executePass(context, version, s, run);
                all.push(record);
            }
        }
    }
    return all;
}

function countPassesForVersion(all: PassRecord[], sampleId: string, version: string): number {
    let passes = 0;
    for (const r of all) {
        const isOtherSample = r.id !== sampleId;
        const isFailedRun = r.ok !== true;
        const shouldSkipRun = isOtherSample || isFailedRun;
        if (shouldSkipRun)
            continue;
        if (r.version === version)
            passes++;
    }
    return passes;
}

export function buildSummaryRows(plan: RunPlan, all: PassRecord[]): string[] {
    const rows: string[] = [];
    for (const s of plan.samplesToRun) {
        const oldPasses = countPassesForVersion(all, s.id, "OLD");
        const newPasses = countPassesForVersion(all, s.id, "NEW");
        rows.push(`${s.id} | ${s.expect} | OLD ${oldPasses}/${plan.runsPerSample} | NEW ${newPasses}/${plan.runsPerSample}`);
    }
    return rows;
}

function writeResultsFile(context: ReplayContext, outPath: string, payload: ResultsPayload): void {
    const newPromptCommit = context.hasNewPromptOverride ? null : getNewPromptCommit();
    const newPromptOverride = context.hasNewPromptOverride ? getNewPromptOverride() : null;
    const { startedAt, finishedAt, all, rows } = payload;
    writeFileSync(outPath, JSON.stringify({ oldPromptCommit: getOldPromptCommit(), newPromptCommit, newPromptOverride, startedAt, finishedAt, runs: all, summary: rows }, null, 2));
}

function main(): void {
    const context = createReplayContext();
    const plan = buildRunPlan(context, readSamples(context), process.argv.slice(2));
    const startedAt = new Date().toISOString();
    const outPath = initLogFile(context, startedAt);
    const all = executeAllPasses(context, plan);
    const finishedAt = new Date().toISOString();
    const rows = buildSummaryRows(plan, all);
    if (plan.isSingleRun)
        writeLogLine(context, JSON.stringify(all[0], null, 2));
    writeResultsFile(context, outPath, { startedAt, finishedAt, all, rows });
    writeLogLine(context, rows.join("\n"));
    writeTokenTotals(context);
    writeLogLine(context, outPath);
}

if (import.meta.main) {
    main();
}
