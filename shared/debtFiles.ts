import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { listWrittenWords } from "./bashWrittenWords.ts";

// The write-sign pattern is replaced by the command reader in bashWrittenWords.ts.
// function getBashWritePattern(): RegExp {
//     return /(>|\btee\b|\bsd\b|\bsed\s+-i|\bcp\b|\bmv\b)/;
// }

function getDebtCheckedPathPattern(): RegExp {
    // return /[^\s'"<>|;&=]+\.(ts|html|css)\b/g;
    return /[^\s'"<>|;&=]+\.(ts|html|css|py)\b/g;
}

function findExistingResolvedPaths(rawPaths: string[], cwd: string): string[] {
    const paths: string[] = [];
    for (let i = 0; i < rawPaths.length; i++) {
        const withHome = rawPaths[i].replace(/^(~|\$HOME)/, process.env.HOME as string);
        const candidate = resolve(cwd, withHome);
        const exists = existsSync(candidate);
        if (!exists)
            continue;
        paths.push(candidate);
    }
    return paths;
}

// Existing .ts, .html, .css and .py paths that a Bash command writes.
export function findBashWrittenDebtCheckedPaths(command: string, cwd: string): string[] {
    // const looksLikeWrite = getBashWritePattern().test(command);
    // if (!looksLikeWrite)
    //     return [];
    // const matches = command.match(getDebtCheckedPathPattern());
    const writtenWords = listWrittenWords(command);
    const writtenText = writtenWords.join(" ");
    const matches = writtenText.match(getDebtCheckedPathPattern());
    const hasMatches = matches !== null;
    if (!hasMatches)
        return [];
    return findExistingResolvedPaths(matches, cwd);
}

function isDebtCheckedFile(path: string): boolean {
    const isTsFile = path.endsWith(".ts");
    const isHtmlFile = path.endsWith(".html");
    const isCssFile = path.endsWith(".css");
    const isPyFile = path.endsWith(".py");
    // return isTsFile || isHtmlFile || isCssFile;
    return isTsFile || isHtmlFile || isCssFile || isPyFile;
}

export function filterUniqueDebtCheckedFiles(paths: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const path of paths) {
        const isEligible = isDebtCheckedFile(path);
        if (!isEligible)
            continue;
        const alreadySeen = seen.has(path);
        if (alreadySeen)
            continue;
        seen.add(path);
        result.push(path);
    }
    return result;
}
