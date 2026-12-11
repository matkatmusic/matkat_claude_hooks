// test-helpers
// Direct rows 32 to 37: typecheck-on-stop and unlisted-items on the bed clone.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type DirectContext, type DirectResult, buildResult, createTypeScriptProject, formatFlag, isHookBlocked, readBlockReason, executeHook, writeJsonLines } from "./strangerDirectSupport.ts";

function getTypecheckScript(): string {
    return "typecheck-on-stop/typecheckOnStop.ts";
}

function getUnlistedScript(): string {
    return "unlisted-items/unlistedItems.ts";
}

function getBadLine(): string {
    return 'const x: number = "hello";\n';
}

function getOkLine(): string {
    return "export const y = 1;\n";
}

function writeEditTranscript(context: DirectContext, name: string, editedFile: string): string {
    const transcript = path.join(context.direct, "transcripts", `${name}.jsonl`);
    const prompt = { type: "user", timestamp: "2026-01-01T00:00:00.000Z", message: { role: "user", content: "go" } };
    const edit = { type: "assistant", timestamp: "2026-01-01T00:00:01.000Z", cwd: path.dirname(editedFile), message: { role: "assistant", model: "claude-sonnet-5-5", content: [{ type: "tool_use", id: "t1", name: "Write", input: { file_path: editedFile } }] } };
    writeJsonLines(transcript, [prompt, edit]);
    return transcript;
}

function executeTypecheck(context: DirectContext, dir: string, transcript: string, isActive: boolean, extraEnv: Record<string, string> = {}) {
    const input = { hook_event_name: "Stop", session_id: "direct-typecheck", cwd: dir, transcript_path: transcript, stop_hook_active: isActive };
    return executeHook(context, getTypecheckScript(), input, dir, extraEnv);
}

export function validateTypecheckTsx(context: DirectContext): DirectResult {
    const dir = createTypeScriptProject(context, "ts-tsx", { "bad.tsx": getBadLine() });
    const run = executeTypecheck(context, dir, writeEditTranscript(context, "tc-tsx", path.join(dir, "bad.tsx")), false);
    const blocks = isHookBlocked(run) && readBlockReason(run).includes("error TS2322");
    const hasSummary = run.stdout.includes("tsc found 1 errors");
    return buildResult(32, "typecheckOnStop (.tsx)", blocks && hasSummary, `.tsx edit starts the check and blocks on error TS2322: ${formatFlag(blocks)}; reason keeps the tsc summary line: ${formatFlag(hasSummary)}`);
}

export function validateTypecheckOtherFiles(context: DirectContext): DirectResult {
    const dir = createTypeScriptProject(context, "ts-other", { "old.ts": getBadLine(), "fresh.ts": getOkLine() });
    const run = executeTypecheck(context, dir, writeEditTranscript(context, "tc-other", path.join(dir, "fresh.ts")), false);
    const notBlocked = !isHookBlocked(run);
    const notesOldError = run.stdout.includes("in other files") && run.stdout.includes("old.ts");
    return buildResult(33, "typecheckOnStop (old error)", notBlocked && notesOldError, `old error in an untouched file does not block: ${formatFlag(notBlocked)}; it is only noted: ${formatFlag(notesOldError)}`);
}

// Moved to live row 65 in run_stranger.ts.

export function validateTypecheckStartFailure(context: DirectContext): DirectResult {
    const dir = createTypeScriptProject(context, "ts-nostart", { "fresh.ts": getOkLine() });
    const fakeBin = path.join(context.direct, "fake-bin");
    mkdirSync(fakeBin, { recursive: true });
    writeFileSync(path.join(fakeBin, "npx"), "#!/bin/sh\necho boom >&2\nexit 3\n");
    chmodSync(path.join(fakeBin, "npx"), 0o755);
    const transcript = writeEditTranscript(context, "tc-nostart", path.join(dir, "fresh.ts"));
    const run = executeTypecheck(context, dir, transcript, false, { PATH: `${fakeBin}:${process.env.PATH}` });
    const isBlocked = isHookBlocked(run);
    const reason = isBlocked ? readBlockReason(run) : "";
    const namesFailure = reason.includes("TSC FAILED TO START") && reason.includes("Exit status 3") && reason.includes("boom");
    return buildResult(35, "typecheckOnStop (no tsc)", isBlocked && namesFailure, `a tsc that cannot start blocks with its exit status and stderr: ${formatFlag(namesFailure)}`);
}

function writeOpenTask(context: DirectContext, sessionId: string, subject: string): void {
    const tasksDir = path.join(context.direct, "tasks", sessionId);
    mkdirSync(tasksDir, { recursive: true });
    writeFileSync(path.join(tasksDir, "1.json"), JSON.stringify({ subject, status: "pending" }));
}

function executeUnlisted(context: DirectContext, sessionId: string, message: string) {
    const input = { hook_event_name: "Stop", session_id: sessionId, stop_hook_active: false, last_assistant_message: message };
    return executeHook(context, getUnlistedScript(), input, context.direct);
}

export function validateUnlistedQuotedAndReworded(context: DirectContext): DirectResult {
    writeOpenTask(context, "direct-unlisted-a", "Create login screens");
    const quoted = executeUnlisted(context, "direct-unlisted-a", 'The phrase "next step: build the login page" is a trigger.');
    const reworded = executeUnlisted(context, "direct-unlisted-a", "next step: build the login screen");
    const ignoresQuote = !isHookBlocked(quoted);
    const matchesReworded = !isHookBlocked(reworded);
    return buildResult(36, "unlistedItems (words)", ignoresQuote && matchesReworded, `quoted "next step:" passes: ${formatFlag(ignoresQuote)}; "login screen" matches task "login screens": ${formatFlag(matchesReworded)}`);
}

export function validateUnlistedSharedWords(context: DirectContext): DirectResult {
    writeOpenTask(context, "direct-unlisted-b", "Fix checkout webhooks logging");
    const run = executeUnlisted(context, "direct-unlisted-b", "next step: build the payment gateway integration for checkout webhooks");
    const blocks = isHookBlocked(run) && readBlockReason(run).includes("payment gateway");
    return buildResult(37, "unlistedItems (overlap)", blocks, `two shared words no longer hide an unrelated missing item: ${formatFlag(blocks)}`);
}
