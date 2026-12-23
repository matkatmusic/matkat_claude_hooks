// test-helpers Builds a folder with a program that prints its arguments as one JSON line.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { executeCommandLine } from "./executeCommandLine.ts";
import { buildAgentDiagramText, buildPromptNote, createWalkFolder } from "./walkDiagramTestHelpers.ts";

export function createArgsFolder(): string {
    const { folder } = createWalkFolder(buildAgentDiagramText(buildPromptNote("x")));
    writeFileSync(join(folder, "args.ts"), "console.log(JSON.stringify(process.argv.slice(2)));\n");
    return folder;
}

export function listArgumentsOfRun(folder: string, runLine: string, argLines: string[], savedValues: Record<string, string[]> = {}): string[] {
    const lines = executeCommandLine(runLine, savedValues, folder, 5, argLines);
    const [argumentsLine] = lines;
    return JSON.parse(argumentsLine);
}
