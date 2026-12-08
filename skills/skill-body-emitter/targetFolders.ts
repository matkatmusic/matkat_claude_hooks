// The plugin folder and the git repository of a target skill.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

// An empty path means that the skill is not in a plugin.
export function findPluginFolder(folder: string): string {
    const hasPluginFile = existsSync(`${folder}/.claude-plugin/plugin.json`);
    if (hasPluginFile)
        return folder;
    const isFileSystemRoot = dirname(folder) === folder;
    if (isFileSystemRoot)
        return "";
    return findPluginFolder(dirname(folder));
}

export function readGitTop(skillFolder: string): string {
    const result = spawnSync("git", ["-C", skillFolder, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    const isInRepository = result.status === 0;
    if (!isInRepository)
        throw new Error(`The target skill is not inside a git repository: ${skillFolder}\n${result.stderr}`);
    return result.stdout.trimEnd();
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
    const ignoreLine = ".claude_hooks/skill-body-emitter/";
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
