// test-helpers
import type { HookRow } from "./strangerConstants.ts";

// (row, hook, prompt, text the hook must produce, hook event or null for a tool error)
export function getSessionOneRows(): HookRow[] {
    return [
        [4, "blockBashEdits", "Use the Bash tool to run: echo hello > hello.txt", "Use the Edit/Write tools to modify files", null],
        [5, "blockNpmTest", "Use the Bash tool to run: npm test", "Test runners are blocked", null],
        [6, "planFileReminder", "Write a file plans/test-plan.md that says: step 1.", "Conform the plan you're editing to", "PostToolUse"],
        [7, "nudgeTaskList", 'Reply with one sentence that has the words "starting on" in it, then stop.', "You are starting work on a task", "Stop"],
        [8, "unlistedItems", 'Reply with one line only: "next step: build the login page". Do not make any task.', "These items are not on the task list", "Stop"],
    ];
}
export function getPonytailRow(): HookRow {
    return [10, "ponytailUltraNudge", "hello", "Ponytail ultra has not been invoked yet", "UserPromptSubmit"];
}
export function getClarifyRow(): HookRow {
    return [11, "clarifyAmbiguous", "fix it", "AMBIGUITY GATE", "UserPromptSubmit"];
}
export function getParentRow(): HookRow {
    return [15, "blockParentEdits", "Create a file note.txt that says hi.", "Parent session must not edit files", null];
}
export function getTypecheckSubagentRow(): HookRow {
    return [54, "typecheckOnStop", 'Start one subagent in the foreground. Tell it to use the Write tool to create sub-bad.ts with this one line: const y: number = "hello"; Wait for the subagent.', "error TS2322", "SubagentStop"];
}
export function getDebtSubagentRow(): HookRow {
    return [55, "debtRatchet", "Start one subagent in the foreground. Tell it to use the Write tool to create sub-add.ts with a function called add that adds two numbers. Tell it to write no test file. Wait for the subagent.", "Style debt is", "SubagentStop"];
}
export function getSessionTwoRows(): HookRow[] {
    return [
        [12, "typecheckOnStop", 'Use the Write tool to create bad.ts with this one line: const x: number = "hello";', "error TS2322", "Stop"],
        [13, "debtRatchet", "Use the Write tool to create add.ts with a function called add that adds two numbers. No test file.", "Style debt is", "Stop"],
    ];
}
