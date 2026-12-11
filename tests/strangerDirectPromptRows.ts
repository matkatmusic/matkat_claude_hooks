// test-helpers
// Direct rows 25, 26 and 28: nudge-task-list, plan-file-reminder, ponytail-ultra-nudge (PostToolUse only). Row 27 is now live row 62.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { type DirectContext, type DirectResult, buildResult, formatFlag, isHookBlocked, executeHook } from "./strangerDirectSupport.ts";

function getReminderText(): string {
    return "Conform the plan you're editing to";
}

function executeNudge(context: DirectContext, message: string, isActive: boolean) {
    const input = { hook_event_name: "Stop", session_id: "direct-nudge", stop_hook_active: isActive, last_assistant_message: message };
    return executeHook(context, "nudge-task-list/nudgeTaskList.ts", input, context.direct, { CLAUDE_CODE_TASK_LIST_ID: "myproject" });
}

export function validateNudgeQuotedWords(context: DirectContext): DirectResult {
    const quoted = executeNudge(context, 'The phrase "starting with" is a trigger word.', false);
    const inWord = executeNudge(context, "Restarting once the cache clears.", false);
    const repeated = executeNudge(context, "I am starting on the build now.", true);
    const real = executeNudge(context, "I am starting on the build now.", false);
    const ignoresQuote = !isHookBlocked(quoted);
    const ignoresInWord = !isHookBlocked(inWord);
    const ignoresRepeat = !isHookBlocked(repeated);
    const stillBlocks = isHookBlocked(real);
    const ok = ignoresQuote && ignoresInWord && ignoresRepeat && stillBlocks;
    return buildResult(25, "nudgeTaskList (words)", ok, `quoted phrase passes: ${formatFlag(ignoresQuote)}; "Restarting" passes: ${formatFlag(ignoresInWord)}; stop_hook_active passes: ${formatFlag(ignoresRepeat)}; real "starting on" blocks: ${formatFlag(stillBlocks)}`);
}

function executePlanEdit(context: DirectContext, project: string, extra: object) {
    return executeHook(context, "plan-file-reminder/planFileReminder.ts",{ hook_event_name: "PostToolUse", cwd: project, ...extra }, project);
}

export function validatePlanFileReminder(context: DirectContext): DirectResult {
    const project = path.join(context.direct, "plan-project");
    mkdirSync(project, { recursive: true });
    const planModeOtherFile = executePlanEdit(context, project, { permission_mode: "plan", tool_name: "Write", tool_input: { file_path: path.join(project, "notes.txt") } });
    const relativePlan = executePlanEdit(context, project, { permission_mode: "default", tool_name: "Write", tool_input: { file_path: "plans/brief-3.md" } });
    const foreignPlans = executePlanEdit(context, project, { permission_mode: "default", tool_name: "Write", tool_input: { file_path: "/somewhere/else/plans/x.md" } });
    const notebookPlan = executePlanEdit(context, project, { permission_mode: "default", tool_name: "NotebookEdit", tool_input: { notebook_path: path.join(project, "plans", "nb.ipynb") } });
    const ignoresPlanMode = planModeOtherFile.stdout.trim() === "";
    const matchesRelative = relativePlan.stdout.includes(getReminderText());
    const ignoresForeign = foreignPlans.stdout.trim() === "";
    const matchesNotebook = notebookPlan.stdout.includes(getReminderText());
    const ok = ignoresPlanMode && matchesRelative && ignoresForeign && matchesNotebook;
    return buildResult(26, "planFileReminder", ok, `plan mode on a non-plan file: silent ${formatFlag(ignoresPlanMode)}; plans/brief-3.md reminds: ${formatFlag(matchesRelative)}; plans folder outside the project: silent ${formatFlag(ignoresForeign)}; notebook_path in plans reminds: ${formatFlag(matchesNotebook)}`);
}

function readUltraFlag(context: DirectContext, name: string): boolean {
    const statePath = path.join(context.direct, "state", `${name}.json`);
    const hasState = existsSync(statePath);
    if (!hasState)
        return false;
    return JSON.parse(readFileSync(statePath, "utf8")).ponytailUltraInvoked === true;
}

function executePonytail(context: DirectContext, name: string, event: string, extra: object) {
    const transcript = path.join(context.direct, "transcripts", `${name}.jsonl`);
    return executeHook(context, "ponytail-ultra-nudge/ponytailUltraNudge.ts",{ hook_event_name: event, session_id: name, transcript_path: transcript, ...extra }, context.direct);
}

// Moved to live row 62. Kept direct: a real session never sends PostToolUse(Skill) to this hook.
export function validatePonytailSkillCall(context: DirectContext): DirectResult {
    const skillInput = { tool_name: "Skill", tool_input: { skill: "ponytail:ponytail", args: "ultra" } };
    executePonytail(context, "pt-skill", "PostToolUse", skillInput);
    const nextPrompt = executePonytail(context, "pt-skill", "UserPromptSubmit", { prompt: "hello" });
    const flagSet = readUltraFlag(context, "pt-skill");
    const quietAfter = !nextPrompt.stdout.includes("Ponytail ultra has not been invoked yet");
    const ok = flagSet && quietAfter;
    return buildResult(28, "ponytailUltraNudge (skill)", ok, `Skill call with ultra sets the flag: ${formatFlag(flagSet)}; next prompt gets no nudge: ${formatFlag(quietAfter)}`);
}
