// test-helpers
// Direct rows 21, 23 and 24: block-parent-edits, check-task-list-id, clarify-ambiguous. Row 22 is now live row 61.
import path from "node:path";
import { type DirectContext, type DirectResult, buildResult, formatFlag, isHookDenied, readDenyReason, executeHook, writeJsonLines } from "./strangerDirectSupport.ts";

function getClarifyScript(): string {
    return "clarify-ambiguous/clarifyAmbiguous.ts";
}

function writeModelTranscript(context: DirectContext, name: string, model: string | null): string {
    const file = path.join(context.direct, "transcripts", `${name}.jsonl`);
    const entries: object[] = [{ type: "user", message: { role: "user", content: "hi" } }];
    if (model !== null)
        entries.push({ type: "assistant", message: { role: "assistant", model, content: [{ type: "text", text: "ok" }] } });
    writeJsonLines(file, entries);
    return file;
}

function executeParentTool(context: DirectContext, transcript: string, toolName: string, toolInput: object) {
    const input = { hook_event_name: "PreToolUse", session_id: "direct-parent", cwd: context.direct, permission_mode: "default", transcript_path: transcript, tool_name: toolName, tool_input: toolInput };
    return executeHook(context, "block-parent-edits/blockParentEdits.ts", input, context.direct);
}

export function validateParentModels(context: DirectContext): DirectResult {
    const writeInput = { file_path: path.join(context.direct, "note.txt"), content: "hi" };
    const newOpus = executeParentTool(context, writeModelTranscript(context, "opus-6", "claude-opus-6-0"), "Write", writeInput);
    const sonnet = executeParentTool(context, writeModelTranscript(context, "sonnet", "claude-sonnet-5-5"), "Write", writeInput);
    const noModel = executeParentTool(context, writeModelTranscript(context, "no-model", null), "Write", writeInput);
    const blocksNewOpus = isHookDenied(newOpus) && readDenyReason(newOpus).includes("Parent session must not edit files");
    const allowsSonnet = !isHookDenied(sonnet);
    const failsLoudly = noModel.status !== 0 && noModel.stderr.includes("no model found");
    const ok = blocksNewOpus && allowsSonnet && failsLoudly;
    return buildResult(21, "blockParentEdits (model)", ok, `claude-opus-6 blocked: ${formatFlag(blocksNewOpus)}; sonnet allowed: ${formatFlag(allowsSonnet)}; no model fails loudly: ${formatFlag(failsLoudly)}`);
}

// Moved to live row 61 in run_stranger.ts.

export function validateTaskListIdName(context: DirectContext): DirectResult {
    const tooShort = executeHook(context, "check-task-list-id/checkTaskListId.ts", "", context.direct, { CLAUDE_CODE_TASK_LIST_ID: "x" });
    const badCharacter = executeHook(context, "check-task-list-id/checkTaskListId.ts", "", context.direct, { CLAUDE_CODE_TASK_LIST_ID: "my project!" });
    const goodName = executeHook(context, "check-task-list-id/checkTaskListId.ts", "", context.direct, { CLAUDE_CODE_TASK_LIST_ID: "myproject" });
    const warnsShort = tooShort.stdout.includes("too short");
    const warnsCharacter = badCharacter.stdout.includes("not allowed");
    const staysQuiet = goodName.stdout.trim() === "";
    const ok = warnsShort && warnsCharacter && staysQuiet;
    return buildResult(23, "checkTaskListId (name)", ok, `"x" warned too short: ${formatFlag(warnsShort)}; "my project!" warned bad character: ${formatFlag(warnsCharacter)}; "myproject" silent: ${formatFlag(staysQuiet)}`);
}

function executeClarify(context: DirectContext, name: string, prompt: string) {
    const transcript = path.join(context.direct, "transcripts", `${name}.jsonl`);
    return executeHook(context, getClarifyScript(), { hook_event_name: "UserPromptSubmit", session_id: name, transcript_path: transcript, prompt }, context.direct);
}

export function validateClarifyWords(context: DirectContext): DirectResult {
    const prefixRun = executeClarify(context, "clarify-prefix", "Please add the new prefix to every column name in the report table and then explain how the final names look afterwards");
    const yesRun = executeClarify(context, "clarify-yes", "yes");
    const brokenRun = executeHook(context, getClarifyScript(),"not json", context.direct);
    const ignoresPrefix = !prefixRun.stdout.includes("AMBIGUITY GATE");
    const ignoresYes = !yesRun.stdout.includes("AMBIGUITY GATE");
    const failsLoudly = brokenRun.status !== 0;
    const ok = ignoresPrefix && ignoresYes && failsLoudly;
    return buildResult(24, "clarifyAmbiguous (words)", ok, `"prefix" no longer counts as "fix": ${formatFlag(ignoresPrefix)}; bare "yes" has no gate: ${formatFlag(ignoresYes)}; bad input fails loudly: ${formatFlag(failsLoudly)}`);
}
