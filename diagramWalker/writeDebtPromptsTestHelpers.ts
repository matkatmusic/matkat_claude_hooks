// test-helpers Writes the prompt files of a small repo with writeDebtPrompts.ts and reads them with fixed path words.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithFiles, executeDebtCommand } from "./debtCommandsTestHelpers.ts";

const hooksFolder = join(import.meta.dirname, "..");

export function buildTypeScriptRepoFiles(): Record<string, string> {
    return {
        "a.ts": "export function get_user_name(): number {\n    return 1;\n}\n",
        "b.ts": 'import { get_user_name } from "./a.ts";\n\nexport function getTotal(): number {\n    return get_user_name();\n}\n',
    };
}

export function buildPythonRepoFiles(): Record<string, string> {
    return {
        "a.py": "def get_user_name():\n    return 1\n",
        "b.py": "from a import get_user_name\n\n\ndef getTotal():\n    return get_user_name()\n",
    };
}

// The repo folder and the claude_hooks folder are fixed words, so the text does not depend on the machine.
function replacePathsWithWords(text: string, repo: string): string {
    return text.replaceAll(repo, "<repo>").replaceAll(hooksFolder, "<hooks>");
}

// The key is the prompt file name. The value is the prompt text.
export function writePromptTextsOfRepo(repoFiles: Record<string, string>, extraArguments: string[]): Record<string, string> {
    const repo = createRepoWithFiles(repoFiles);
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("writeDebtPrompts.ts", [repo, logPath, ...extraArguments]);
    if (run.status !== 0)
        throw new Error(run.stderr);
    const promptTexts: Record<string, string> = {};
    for (const promptPath of run.stdout.trim().split("\n"))
        promptTexts[promptPath.slice(promptPath.lastIndexOf("/") + 1)] = replacePathsWithWords(readFileSync(promptPath, "utf8"), repo);
    return promptTexts;
}

export function readFixtureTexts(fixtureFolderName: string): Record<string, string> {
    const fixtureFolder = join(import.meta.dirname, "promptFixtures", fixtureFolderName);
    const fixtureTexts: Record<string, string> = {};
    for (const fileName of readdirSync(fixtureFolder))
        fixtureTexts[fileName] = readFileSync(join(fixtureFolder, fileName), "utf8");
    return fixtureTexts;
}

// A command line that starts with bun is not a line that names the function.
export function listLinesWithBoth(text: string, firstPart: string, secondPart: string): string[] {
    const matchingLines: string[] = [];
    for (const line of text.split("\n")) {
        const hasBoth = line.includes(firstPart) && line.includes(secondPart);
        const isCommandLine = line.startsWith("bun ");
        if (hasBoth && !isCommandLine)
            matchingLines.push(line);
    }
    return matchingLines;
}

export function listCommandLinesOfText(promptText: string): string[] {
    const commandLines: string[] = [];
    for (const line of promptText.split("\n")) {
        const isCommand = line.startsWith("bun ");
        if (isCommand)
            commandLines.push(line);
    }
    return commandLines;
}
