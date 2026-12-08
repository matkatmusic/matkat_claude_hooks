import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from "fs";
import { spawnSync } from "node:child_process";
import { loadPrompt, NEW_PROMPT_COMMIT, NEW_PROMPT_OVERRIDE, OLD_PROMPT_COMMIT } from "./replayCheckerPrompts.ts";

/*
*   Usage by model:
*        claude-opus-5-5:  2.6k input, 24.3k output, 6.3m cache read, 209.2k cache write ($3.43)
*       claude-sonnet-5-5:  16.7k input, 24.9k output, 2.2m cache read, 164.1k cache write ($0.92)
*       claude-haiku-5-5:  247 input, 2.8k output, 141.1k cache read, 33.5k cache write ($0.0070)
*/

interface Sample {
    id: string;
    expect: boolean;
    text: string;
}

interface TokenTotals {
    input: number;
    output: number;
    cacheWrite: number;
    cacheRead: number;
}

interface ClaudeUsage {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens: number;
    cache_read_input_tokens: number;
}

interface PassRecord {
    version: string;
    id: string;
    expect: boolean;
    run: number;
    ok: boolean;
    reason: string;
    raw: string;
}

interface ReplayContext {
    dir: string;
    hasNewPromptOverride: boolean;
    logFilePath: string;
    tokenTotals: TokenTotals;
    prompts: Record<string, string>;
}

interface RunPlan {
    versionsToRun: string[];
    samplesToRun: Sample[];
    runsPerSample: number;
    isSingleRun: boolean;
}

interface ResultsPayload {
    startedAt: string;
    finishedAt: string;
    all: PassRecord[];
    rows: string[];
}

function createReplayContext(): ReplayContext {
    const hasNewPromptOverride = NEW_PROMPT_OVERRIDE !== "";
    const newPrompt = hasNewPromptOverride ? NEW_PROMPT_OVERRIDE : loadPrompt(NEW_PROMPT_COMMIT);
    return {
        dir: import.meta.dirname,
        hasNewPromptOverride,
        logFilePath: "",
        tokenTotals: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 },
        prompts: { OLD: loadPrompt(OLD_PROMPT_COMMIT), NEW: newPrompt },
    };
}

function writeLogLine(context: ReplayContext, text: string): void {
    console.log(text);
    appendFileSync(context.logFilePath, `${text}\n`);
}

function readSamples(context: ReplayContext): Sample[] {
    return JSON.parse(readFileSync(`${context.dir}/samples.json`, "utf8"));
}

function getClaudeArguments(): string[] {
    const systemPrompt = "You are a reviewer of assistant replies, tasked with determining if the assistant's reply matches certain criteria. Follow the prompt.";
    return ["-p", "--model", "claude-haiku-5-5", "--setting-sources", "", "--system-prompt", systemPrompt, "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--output-format", "json"];
}

function addUsageToTokenTotals(context: ReplayContext, usage: ClaudeUsage): void {
    context.tokenTotals.input += usage.input_tokens;
    context.tokenTotals.output += usage.output_tokens;
    context.tokenTotals.cacheWrite += usage.cache_creation_input_tokens;
    context.tokenTotals.cacheRead += usage.cache_read_input_tokens;
}

function writeModelText(context: ReplayContext, modelText: string): void {
    const trimmed = modelText.trim();
    const looksLikeJson = trimmed.startsWith("{") && trimmed.endsWith("}");
    if (looksLikeJson)
        writeLogLine(context, JSON.stringify(JSON.parse(trimmed), null, 2));
    else
        writeLogLine(context, modelText);
}

function fetchModelOutput(context: ReplayContext, prompt: string): string {
    const proc = spawnSync("claude", getClaudeArguments(), { input: prompt, encoding: "utf8", cwd: context.dir });
    if (proc.status !== 0)
        throw new Error(`exit ${proc.status}: ${proc.stderr}`);
    const envelope = JSON.parse(proc.stdout);
    addUsageToTokenTotals(context, envelope.usage);
    const modelText: string = envelope.result;
    writeModelText(context, modelText);
    return modelText;
}

function writeTokenTotals(context: ReplayContext): void {
    const totals = context.tokenTotals;
    const total = totals.input + totals.output + totals.cacheWrite + totals.cacheRead;
    writeLogLine(context, `tokens: input ${totals.input}, output ${totals.output}, cache write ${totals.cacheWrite}, cache read ${totals.cacheRead}, total ${total}`);
}

function executePass(context: ReplayContext, version: string, s: Sample, run: number): PassRecord {
    const hookInput = JSON.stringify({ last_assistant_message: s.text, stop_hook_active: false });
    const prompt = context.prompts[version].split("$ARGUMENTS").join(hookInput);
    writeLogLine(context, `=== ${version} ${s.id} run ${run} prompt ===`);
    writeLogLine(context, prompt);
    const raw = fetchModelOutput(context, prompt);
    const verdict = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return { version, id: s.id, expect: s.expect, run, ok: verdict.ok, reason: verdict.reason, raw };
}

function getUsageText(): string {
    return "usage: bun replayChecker.ts [<OLD|NEW> <sample-id>]";
}

function findSampleById(samples: Sample[], sampleId: string): Sample {
    const validIds: string[] = [];
    let pickedSample = samples[0];
    let foundSample = false;
    for (const s of samples) {
        validIds.push(s.id);
        if (s.id === sampleId) {
            pickedSample = s;
            foundSample = true;
        }
    }
    if (!foundSample)
        throw new Error(`unknown sample id "${sampleId}". valid sample ids: ${validIds.join(", ")}. ${getUsageText()}`);
    return pickedSample;
}

function buildSingleRunPlan(context: ReplayContext, samples: Sample[], version: string, sampleId: string): RunPlan {
    const validVersions = Object.keys(context.prompts);
    const isKnownVersion = validVersions.includes(version);
    if (!isKnownVersion)
        throw new Error(`unknown version "${version}". valid versions: ${validVersions.join(", ")}. ${getUsageText()}`);
    const pickedSample = findSampleById(samples, sampleId);
    return { versionsToRun: [version], samplesToRun: [pickedSample], runsPerSample: 1, isSingleRun: true };
}

function buildRunPlan(context: ReplayContext, samples: Sample[], args: string[]): RunPlan {
    const hasWrongArgCount = args.length !== 0 && args.length !== 2;
    if (hasWrongArgCount)
        throw new Error(`expected 0 or 2 arguments, got ${args.length}. ${getUsageText()}`);
    const isSingleRun = args.length === 2;
    if (isSingleRun)
        return buildSingleRunPlan(context, samples, args[0], args[1]);
    return { versionsToRun: ["OLD", "NEW"], samplesToRun: samples, runsPerSample: 3, isSingleRun };
}

function startLogFile(context: ReplayContext, startedAt: string): string {
    const resultsDir = `${context.dir}/results`;
    mkdirSync(resultsDir, { recursive: true });
    const timestamp = startedAt.slice(0, 19).replaceAll(":", "-");
    context.logFilePath = `${resultsDir}/${timestamp}.log`;
    writeLogLine(context, `old prompt: ${OLD_PROMPT_COMMIT}`);
    const newPromptLabel = context.hasNewPromptOverride ? "NEW_PROMPT_OVERRIDE" : NEW_PROMPT_COMMIT;
    writeLogLine(context, `new prompt: ${newPromptLabel}`);
    return `${resultsDir}/${timestamp}.json`;
}

function runAllPasses(context: ReplayContext, plan: RunPlan): PassRecord[] {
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

function buildSummaryRows(plan: RunPlan, all: PassRecord[]): string[] {
    const rows: string[] = [];
    for (const s of plan.samplesToRun) {
        const oldPasses = countPassesForVersion(all, s.id, "OLD");
        const newPasses = countPassesForVersion(all, s.id, "NEW");
        rows.push(`${s.id} | ${s.expect} | OLD ${oldPasses}/${plan.runsPerSample} | NEW ${newPasses}/${plan.runsPerSample}`);
    }
    return rows;
}

function writeResultsFile(context: ReplayContext, outPath: string, payload: ResultsPayload): void {
    const newPromptCommit = context.hasNewPromptOverride ? null : NEW_PROMPT_COMMIT;
    const newPromptOverride = context.hasNewPromptOverride ? NEW_PROMPT_OVERRIDE : null;
    const { startedAt, finishedAt, all, rows } = payload;
    writeFileSync(outPath, JSON.stringify({ oldPromptCommit: OLD_PROMPT_COMMIT, newPromptCommit, newPromptOverride, startedAt, finishedAt, runs: all, summary: rows }, null, 2));
}

function main(): void {
    const context = createReplayContext();
    const plan = buildRunPlan(context, readSamples(context), process.argv.slice(2));
    const startedAt = new Date().toISOString();
    const outPath = startLogFile(context, startedAt);
    const all = runAllPasses(context, plan);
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
