// Writes one exported value job as the prompt text of its helper.
import type { ExportedValueJob } from "./exportedValueJobs.ts";

function formatHeaderSection(job: ExportedValueJob): string[] {
    return [`Fix the exported values of one file: ${job.sourcePath}`, `Exported values to fix: ${job.valueNames.join(", ")}`];
}

function formatFileSection(job: ExportedValueJob): string[] {
    const lines = ["", "Edit only these files:"];
    for (const filePath of job.fileSet)
        lines.push(`- ${filePath}`);
    return lines;
}

function formatMessageSection(job: ExportedValueJob): string[] {
    const lines = ["", "## Messages"];
    for (const entry of job.messages)
        lines.push(`- line ${entry.line}, column ${entry.column}: ${entry.message}`);
    lines.push("The line numbers are from before other edits. Find each value by its name.");
    return lines;
}

function formatVerbRule(verbs: string[]): string[] {
    const hasVerbs = verbs.length > 0;
    if (!hasVerbs)
        return [];
    return [`- (e) A function name starts with one of these verbs: ${verbs.join(", ")}`];
}

function formatRuleSection(verbs: string[]): string[] {
    return [
        "",
        "## Rules",
        "- (a) Follow the message: move the value into a function, or into a static member of a class that has a private constructor and a getInstance() method.",
        "- (b) An object that code changes after load must stay one shared object: use the class form. Do not build a new object on each call.",
        "- (c) A static field of a class must not call a function outside the class that reads the class: that crashes at load.",
        "- (d) Update every use of the value in the files of the list, also uses in type positions such as typeof NAME.",
        ...formatVerbRule(verbs),
        "- (f) If a file outside the list uses the value, do not edit it: name it in your report.",
        "- (g) Do not run tests. Do not commit and do not stage.",
        "- (h) Some files are copies that must stay the same text in every mod folder (logHookFailure.ts, the dispatchSettings parts). If you change one copy, make the same change in every copy that is in your file list. If a copy is not in your list, do not edit any copy: name it in your report.",
    ];
}

export function formatExportedValuePrompt(job: ExportedValueJob, verbs: string[]): string {
    const lines = [...formatHeaderSection(job), ...formatFileSection(job), ...formatMessageSection(job), ...formatRuleSection(verbs)];
    return `${lines.join("\n")}\n`;
}
