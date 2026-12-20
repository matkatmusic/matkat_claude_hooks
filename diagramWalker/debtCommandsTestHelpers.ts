// test-helpers Builds a small git repo and runs the debt commands of the walker on it.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createGitFolder } from "./walkDiagramTestHelpers.ts";

interface CommandRun {
    status: number | null;
    stdout: string;
    stderr: string;
}

export function createRepoWithFiles(fileTexts: Record<string, string>): string {
    const repo = createGitFolder();
    for (const [fileName, fileText] of Object.entries(fileTexts))
        writeFileSync(join(repo, fileName), fileText);
    return repo;
}

export function executeDebtCommand(commandName: string, commandArguments: string[]): CommandRun {
    const run = spawnSync("bun", [join(import.meta.dirname, commandName), ...commandArguments], { encoding: "utf8" });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

export function buildMinimalSourceText(): string {
    return "export function getValue(): number {\n    return 1;\n}\n";
}

export function buildMinimalTestText(): string {
    return 'import { test } from "node:test";\n\ntest("test_value", () => {});\n';
}

export function buildLongTypeScriptText(lineCount: number): string {
    const lines: string[] = [];
    for (let index = 0; lines.length < lineCount; index++)
        lines.push(`export function getValue${index}(): number {`, `    return ${index};`, "}");
    return lines.join("\n") + "\n";
}
