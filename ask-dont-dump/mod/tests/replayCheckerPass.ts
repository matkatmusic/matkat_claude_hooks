import { appendFileSync } from "fs";
import { spawnSync } from "node:child_process";

export interface Sample {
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

export interface PassRecord {
    version: string;
    id: string;
    expect: boolean;
    run: number;
    ok: boolean;
    reason: string;
    raw: string;
}

export interface ReplayContext {
    dir: string;
    hasNewPromptOverride: boolean;
    logFilePath: string;
    tokenTotals: TokenTotals;
    prompts: Record<string, string>;
}

export function writeLogLine(context: ReplayContext, text: string): void {
    console.log(text);
    appendFileSync(context.logFilePath, `${text}\n`);
}

function getClaudeArguments(): string[] {
    const systemPrompt = "You are a reviewer of assistant replies, tasked with determining if the assistant's reply matches certain criteria. Follow the prompt.";
    return ["-p", "--model", "claude-haiku-5-5", "--setting-sources", "", "--system-prompt", systemPrompt, "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--output-format", "json"];
}

export function addUsageToTokenTotals(context: ReplayContext, usage: ClaudeUsage): void {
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

export function writeTokenTotals(context: ReplayContext): void {
    const totals = context.tokenTotals;
    const total = totals.input + totals.output + totals.cacheWrite + totals.cacheRead;
    writeLogLine(context, `tokens: input ${totals.input}, output ${totals.output}, cache write ${totals.cacheWrite}, cache read ${totals.cacheRead}, total ${total}`);
}

export function executePass(context: ReplayContext, version: string, s: Sample, run: number): PassRecord {
    const hookInput = JSON.stringify({ last_assistant_message: s.text, stop_hook_active: false });
    const prompt = context.prompts[version].split("$ARGUMENTS").join(hookInput);
    writeLogLine(context, `=== ${version} ${s.id} run ${run} prompt ===`);
    writeLogLine(context, prompt);
    const raw = fetchModelOutput(context, prompt);
    const verdict = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return { version, id: s.id, expect: s.expect, run, ok: verdict.ok, reason: verdict.reason, raw };
}
