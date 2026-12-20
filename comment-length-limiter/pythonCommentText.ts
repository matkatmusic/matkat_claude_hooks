import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { resolve } from "node:path";
import { getPythonCommand } from "../debt-ratchet/debtPython.ts";
import { getDividerPattern, getParagraphMarkPattern } from "./commentText.ts";

export interface PythonComments {
    tree: string; commentLineIndexes: number[];
}

// A ## comment opts out, as /// does.
export function getPythonCommentPattern(): RegExp {
    return /^(\s*)(#)(?!#) ?(.*)$/;
}

function getPythonDirectivePattern(): RegExp {
    return /^(noqa|type:|pylint:|pyright:|mypy:|ruff:|fmt:|isort:|yapf:|nosec|pragma:|region|endregion|test-helpers|-\*-|!|\/\/\/|%%)/;
}

function listPythonShapePatterns(): RegExp[] {
    return [
        /[(\[{]$|^[)\]}]/,
        /^[\w.]+(\s*,\s*[\w.]+)+,?$/,
        /^("[^"]*"|'[^']*'|\d+)\s*[,:]/,
        /^@[\w.]+(\(.*\))?$/,
        /^[\w.]+(\[.*\])?\s*(:\s*[\w.\[\], |]+)?\s*([-+*\/|&%]|\/\/|\*\*)?=(?!=)\s*\S/,
        // /^(await\s+)?[\w.]+\(.*\),?$/,
        /^(await\s+)?[\w.]+\(.*\),?(\s*#.*)?$/,
        /^(await\s+)?[\w.]+\([^)]*,$/,
        /^(async\s+)?(def|class)\s+\w+\(.*,$/,
    ];
}

function listPythonStatementPatterns(): RegExp[] {
    return [
        /^(if|elif|for|while|with|def|class|except|match|case|async)\b.*:$/,
        /^(else|try|except|finally)\s*:$/,
        /^(if|elif)\b.*:\s+\S/,
        // /^(return|yield|raise)(\s+([\w.]+(\(.*\))?|"[^"]*"|'[^']*'))?$/,
        /^(return|yield)\b/,
        /^raise(\s+([\w.]+(\(.*\))?|"[^"]*"|'[^']*'))?$/,
        /^(pass|break|continue)$/,
        /^(import\s+[\w.]+(\s+as\s+\w+)?|from\s+[\w.]+\s+import\s+[\w*(].*)$/,
        /^(assert|del|global|nonlocal)\s+[\w.]+(\s*(==|!=|<|>|,|\[|\().*)?$/,
    ];
}

export function isPythonBodyCode(body: string): boolean {
    for (const pattern of [...listPythonShapePatterns(), ...listPythonStatementPatterns()]) {
        const isMatch = pattern.test(body);
        if (isMatch)
            return true;
    }
    return false;
}

export function isNewPythonRunStart(body: string): boolean {
    const isDivider = getDividerPattern().test(body);
    const isParagraphMark = getParagraphMarkPattern().test(body);
    const isDirective = getPythonDirectivePattern().test(body);
    return isDivider || isParagraphMark || isDirective;
}

export function isPythonRunProse(bodies: string[]): boolean {
    if (bodies.length === 0)
        return false;
    const startsWithDirective = getPythonDirectivePattern().test(bodies[0]);
    if (startsWithDirective)
        return false;
    for (const body of bodies) {
        const isCode = isPythonBodyCode(body);
        if (isCode)
            return false;
    }
    return true;
}

export function executePythonCommentScript(source: string): SpawnSyncReturns<string> {
    const [command, ...commandArguments] = getPythonCommand();
    const scriptArguments = [...commandArguments, "-B", resolve(import.meta.dirname, "listPythonComments.py")];
    const input = JSON.stringify({ source });
    const result = spawnSync(command, scriptArguments, { cwd: import.meta.dirname, encoding: "utf8", input, maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    return result;
}

export function listPythonCommentLines(source: string): PythonComments {
    const result = executePythonCommentScript(source);
    const isFailed = result.status !== 0;
    if (isFailed)
        throw new Error(result.stderr);
    return JSON.parse(result.stdout);
}
