// test-helpers Walks debtRatchetRun.mmd on a repo with a snake_case function and runs the rename command of the prompt file.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createGitFolder } from "./walkDiagramTestHelpers.ts";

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

export function readPromptTextOfWalk(walkStdout: string): string {
    const promptPath = walkStdout.match(/\S+\/prompts\/\S+\.md/)![0];
    return readFileSync(promptPath, "utf8");
}

export function listCommandLinesOfPrompt(promptText: string): string[] {
    const commandLines: string[] = [];
    for (const line of promptText.split("\n")) {
        const isCommand = line.startsWith("bun ");
        if (isCommand)
            commandLines.push(line);
    }
    return commandLines;
}

// The command runs from another folder, so the --cwd of the command is what finds the repo.
export function executeRenameCommand(commandLine: string, newName: string): { status: number | null; stdout: string; stderr: string } {
    const filledLine = commandLine.replace("NEW_NAME", newName);
    const run = spawnSync("sh", ["-c", filledLine], { cwd: createGitFolder(), encoding: "utf8" });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
