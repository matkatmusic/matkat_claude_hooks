import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

function getFixWorkflowFolder(projectTop: string): string {
    return `${projectTop}/.claude_hooks/clear-debt-ratchet`;
}

export function getFixWorkflowCopyPath(projectTop: string): string {
    return `${getFixWorkflowFolder(projectTop)}/clearDebtFixFiles.workflow.js`;
}

export function getExportedValueWorkflowCopyPath(projectTop: string): string {
    return `${getFixWorkflowFolder(projectTop)}/clearDebtExportedValues.workflow.js`;
}

export function getLoopWorkflowCopyPath(projectTop: string): string {
    return `${getFixWorkflowFolder(projectTop)}/clearDebtLoop.workflow.js`;
}

export function getPromptsFolder(projectTop: string): string {
    return `${getFixWorkflowFolder(projectTop)}/prompts`;
}

// --no-index: a tracked file in the folder must not hide the rule.
function isIgnoredByGit(projectTop: string, folder: string): boolean {
    const check = spawnSync("git", ["-C", projectTop, "check-ignore", "-q", "--no-index", folder], { encoding: "utf8" });
    const isIgnored = check.status === 0;
    if (isIgnored)
        return true;
    const isNotIgnored = check.status === 1;
    if (isNotIgnored)
        return false;
    throw new Error(`git check-ignore failed in ${projectTop}: ${check.stderr}`);
}

export function addGitignoreLine(projectTop: string): void {
    const gitignorePath = `${projectTop}/.gitignore`;
    const ignoreLine = ".claude_hooks/clear-debt-ratchet/";
    const isIgnored = isIgnoredByGit(projectTop, ignoreLine);
    if (isIgnored)
        return;
    const hasGitignore = existsSync(gitignorePath);
    const text = hasGitignore ? readFileSync(gitignorePath, "utf8") : "";
    const isEmptyText = text === "";
    const hasEndingNewline = text.endsWith("\n");
    const isAtLineStart = isEmptyText || hasEndingNewline;
    const separator = isAtLineStart ? "" : "\n";
    appendFileSync(gitignorePath, `${separator}${ignoreLine}\n`);
}
