// Writes one exported value job as the prompt text of its helper.
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import type { ExportedValueJob } from "./exportedValueJobs.ts";
import { DebtKind } from "./debtKinds.ts";
import { formatDebtCheckSection, formatTestKeepSection, getDebtCheckCommand } from "./formatDebtCheck.ts";

function formatHeaderSection(job: ExportedValueJob): string[] {
    return [`Fix the exported values of one file: ${job.sourcePath}`, `Exported values to fix: ${job.valueNames.join(", ")}`];
}

function formatFileSection(job: ExportedValueJob): string[] {
    // const lines = ["", "Edit these files, and each other file that rule (f) or (h) names:"];
    const isPythonName = isPythonFile(job.sourcePath);
    const ruleNames = isPythonName ? "rule (f)" : "rule (f) or (h)";
    const lines = ["", `Edit these files, and each other file that ${ruleNames} names:`];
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

export function formatRuleSection(verbs: string[]): string[] {
    return [
        "",
        "## Rules",
        "- (a) Follow the message: move the value into a function, or into a static member of a class that has a private constructor and a getInstance() method.",
        "- (b) An object that code changes after load must stay one shared object: use the class form. Do not build a new object on each call.",
        "- (c) A static field of a class must not call a function outside the class that reads the class: that crashes at load.",
        /*
          Old rule: "- (d) Update every use of the value in the files of the list,

          also uses in type positions such as typeof NAME.",
        */
        "- (d) Update every use of the value in every file that uses it, also uses in type positions such as typeof NAME.",
        ...formatVerbRule(verbs),
        /* Old rule:
        "- (f) If a file outside the list uses the value,
        do not edit it: name it in your report.",
        */
        "- (f) If a file outside the list uses the value, edit it too. Another helper can edit that file: read it again just before each edit, and change only the lines that hold the old name.",
        "- (g) Do not run tests. Do not commit and do not stage.",
        /*
          Old rule: "- (h) Some files are copies that must stay the same text

          in every mod folder (logHookFailure.ts, the dispatchSettings parts).

          If you change one copy, make the same change in every copy that is in your file list.

          If a copy is not in your list, do not edit any copy: name it in your report.",
        */
        "- (h) Some files are copies that must stay the same text in every mod folder (logHookFailure.ts, the dispatchSettings parts). If you change one copy, make the same change in every copy, also in a copy outside your file list.",
    ];
}

function formatPythonRuleSection(verbs: string[]): string[] {
    return [
        "",
        "## Rules",
        "- (a) Follow the message: move the value into a function, or into a class with a getInstance classmethod that builds it one time.",
        "- (b) An object that code changes after load stays one shared object: use the class form.",
        "- (c) A class attribute must not call code that reads the class while the module loads.",
        "- (d) Update every use of the value in every file that uses it, also module.NAME uses, type hints and __all__.",
        ...formatVerbRule(verbs),
        "- (f) If a file outside the list uses the value, edit it too. Another helper can edit that file: read it again just before each edit, and change only the lines that hold the old name.",
        "- (g) Do not run tests. Do not commit and do not stage.",
        // "- (i) When a getter changes how existing code behaves, do not guess: keep the variable and end the final answer with one line: left for you: <file>:<name>: <reason>",
        "- (i) When a getter changes how existing code behaves, do not guess: keep the variable.",
    ];
}

export function formatRuleSectionOfFile(sourcePath: string, verbs: string[]): string[] {
    const isPythonName = isPythonFile(sourcePath);
    if (isPythonName)
        return formatPythonRuleSection(verbs);
    return formatRuleSection(verbs);
}

export function formatExportedValuePrompt(job: ExportedValueJob, verbs: string[]): string {
    // const lines = [...formatHeaderSection(job), ...formatFileSection(job), ...formatMessageSection(job), ...formatRuleSection(verbs), ...formatTestKeepSection(), ...formatDebtCheckSection(getDebtCheckCommand(job.fileSet), job.sourcePath)];
    const lines = [...formatHeaderSection(job), ...formatFileSection(job), ...formatMessageSection(job), ...formatRuleSectionOfFile(job.sourcePath, verbs), ...formatTestKeepSection(), ...formatDebtCheckSection(getDebtCheckCommand(job.fileSet, DebtKind.GlobalVariable), job.sourcePath)];
    return `${lines.join("\n")}\n`;
}
