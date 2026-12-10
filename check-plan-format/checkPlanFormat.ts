#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname } from "node:path";

// PreToolUse hook (Write|Edit): plans in plans/ folders must be <name>.plan.json files; other .json files stay untouched.

interface ToolInput { file_path: string; content: string; old_string: string; new_string: string; replace_all?: boolean }

interface HookInput { tool_name: string; tool_input: ToolInput }

function isNonEmptyString(value: unknown): boolean {
    const isString = typeof value === "string";
    const isNotEmpty = value !== "";
    return isString && isNotEmpty;
}

function getJsonParseProblem(planText: string): string | undefined {
    try {
        JSON.parse(planText);
        return undefined;
    }
    catch (error) {
        return `The file is not valid JSON: ${(error as Error).message}`;
    }
}

function getPlanShapeProblem(plan: Record<string, unknown>): string | undefined {
    const isObject = plan !== null && typeof plan === "object" && !Array.isArray(plan);
    if (!isObject)
        return "The file must be one JSON object with a title and a sections array.";
    const hasTitle = isNonEmptyString(plan.title);
    if (!hasTitle)
        return 'The plan needs a "title" string.';
    const hasSections = Array.isArray(plan.sections) && plan.sections.length > 0;
    if (!hasSections)
        return 'The plan needs a "sections" array with at least one section.';
    return undefined;
}

function getSectionKeyProblem(section: Record<string, unknown> | null, index: number): string | undefined {
    for (const key of ["id", "intent", "how"]) {
        const hasValue = isNonEmptyString(section?.[key]);
        if (!hasValue)
            return `Section ${index} needs an "${key}" string.`;
    }
    return undefined;
}

function getSectionsProblem(sections: Array<Record<string, unknown> | null>): string | undefined {
    const seenIds = new Set<unknown>();
    for (const [index, section] of sections.entries()) {
        const keyProblem = getSectionKeyProblem(section, index);
        if (keyProblem)
            return keyProblem;
        const isDuplicate = seenIds.has(section?.id);
        if (isDuplicate)
            return `Two sections have the id "${section?.id}". Each id must be unique.`;
        seenIds.add(section?.id);
    }
    return undefined;
}

function getPlanProblem(planText: string): string | undefined {
    const jsonProblem = getJsonParseProblem(planText);
    if (jsonProblem)
        return jsonProblem;
    const plan = JSON.parse(planText);
    const shapeProblem = getPlanShapeProblem(plan);
    if (shapeProblem)
        return shapeProblem;
    return getSectionsProblem(plan.sections);
}

function replaceFirstOccurrence(text: string, search: string, replacement: string): string {
    const start = text.indexOf(search);
    const isFound = start !== -1;
    if (!isFound)
        return text;
    return text.slice(0, start) + replacement + text.slice(start + search.length);
}

function getPlanTextAfterToolCall(toolName: string, toolInput: ToolInput): string {
    if (toolName === "Write")
        return toolInput.content;
    const existingText = readFileSync(toolInput.file_path, "utf8");
    if (toolInput.replace_all)
        return existingText.replaceAll(toolInput.old_string, toolInput.new_string);
    return replaceFirstOccurrence(existingText, toolInput.old_string, toolInput.new_string);
}

function denyToolCall(reason: string): void {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }));
}

function denyMarkdownPlan(filePath: string): void {
    const planName = basename(filePath, ".md");
    denyToolCall(`Write plans as JSON, not Markdown. Write plans/${planName}.plan.json: {"title": "...", "sections": [{"id": "...", "intent": "...", "how": "..."}]}. Then jq can read each section by id.`);
}

function denyInvalidPlanJson(toolName: string, toolInput: ToolInput): void {
    const problem = getPlanProblem(getPlanTextAfterToolCall(toolName, toolInput));
    if (problem)
        denyToolCall(`${problem} A plan is {"title": "...", "sections": [{"id": "...", "intent": "...", "how": "..."}]}.`);
}

function denyPlanFileProblems(input: HookInput, filePath: string): void {
    const isMarkdownFile = extname(filePath) === ".md";
    const isPlanJsonFile = filePath.endsWith(".plan.json");
    if (isMarkdownFile)
        denyMarkdownPlan(filePath);
    else if (isPlanJsonFile)
        denyInvalidPlanJson(input.tool_name, input.tool_input);
}

function main() {
    const input: HookInput = JSON.parse(readFileSync(0, "utf8"));
    const filePath = input.tool_input.file_path;
    const isClaudeFolderFile = filePath.startsWith(`${homedir()}/.claude/`);
    const isPlansFolderFile = filePath.split("/").includes("plans");
    if (!isClaudeFolderFile) {
        if (isPlansFolderFile)
            denyPlanFileProblems(input, filePath);
    }
}

if (import.meta.main) {
    main();
}
