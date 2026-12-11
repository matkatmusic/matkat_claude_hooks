// The folder for the generated files of one run: inside the project and out of git.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";

// --no-index: a tracked file in the folder must not hide the rule.
function isIgnoredByGit(repoRoot: string, folder: string): boolean {
    const check = spawnSync("git", ["-C", repoRoot, "check-ignore", "-q", "--no-index", folder], { encoding: "utf8" });
    const isIgnored = check.status === 0;
    const isNotIgnored = check.status === 1;
    const isAnswered = isIgnored || isNotIgnored;
    if (!isAnswered)
        throw new Error(`git check-ignore failed in ${repoRoot}: ${check.stderr}`);
    return isIgnored;
}

function appendOwnLine(path: string, line: string): void {
    const hasFile = existsSync(path);
    const text = hasFile ? readFileSync(path, "utf8") : "";
    const isEmptyText = text === "";
    const hasEndingNewline = text.endsWith("\n");
    const isAtLineStart = isEmptyText || hasEndingNewline;
    const separator = isAtLineStart ? "" : "\n";
    appendFileSync(path, `${separator}${line}\n`);
}

export function createOutputFolder(repoRoot: string, stamp: string): string {
    const ignoreLine = ".claude_hooks/prune-tests/";
    const outputFolder = `${repoRoot}/${ignoreLine}${stamp}`;
    mkdirSync(`${outputFolder}/verdicts`, { recursive: true });
    const isIgnored = isIgnoredByGit(repoRoot, ignoreLine);
    if (!isIgnored)
        appendOwnLine(`${repoRoot}/.gitignore`, ignoreLine);
    return outputFolder;
}
