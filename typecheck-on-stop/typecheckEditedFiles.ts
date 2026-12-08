import { readFileSync, existsSync } from "node:fs";
import { dirname, basename, join, resolve } from "node:path";
import { findEditedFilePaths } from "../shared/debtTranscript.ts";
import { findSubagentEditedFilePaths } from "../shared/debtSubagentTranscript.ts";

// const typeScriptExtensions = [".ts", ".tsx", ".mts", ".cts"];

export interface StopInput {
    readonly cwd: string;
    readonly transcript_path: string;
    readonly agent_transcript_path?: string;
    readonly settings?: Record<string, string>;
}

function getTypeScriptExtensions(): string[] {
    return [".ts", ".tsx", ".mts", ".cts"];
}

function isTypeScriptFile(path: string): boolean {
    const typeScriptExtensions = getTypeScriptExtensions();
    for (let i = 0; i < typeScriptExtensions.length; i++) {
        const hasExtension = path.endsWith(typeScriptExtensions[i]);
        if (hasExtension)
            return true;
    }
    return false;
}

export function readStopInput(): StopInput {
    return JSON.parse(readFileSync(0, "utf8"));
}

function listSubagentEditedFiles(agentTranscriptPath: string): string[] {
    const hasAgentTranscript = existsSync(agentTranscriptPath);
    if (!hasAgentTranscript)
        process.exit(0);
    const agentTranscript = readFileSync(agentTranscriptPath, "utf8");
    return findEditedFilePaths(agentTranscript).files;
}

function listSubagentFilesOfTurn(transcriptPath: string, turnStartTimestamp: string): string[] {
    const transcriptDir = dirname(transcriptPath);
    const sessionId = basename(transcriptPath, ".jsonl");
    const subagentsDir = join(transcriptDir, sessionId, "subagents");
    return findSubagentEditedFilePaths(subagentsDir, turnStartTimestamp);
}

function listMainEditedFiles(transcriptPath: string): string[] {
    const transcript = readFileSync(transcriptPath, "utf8");
    const turn = findEditedFilePaths(transcript);
    const files = turn.files;
    const turnStartTimestamp = turn.turnStartTimestamp;
    if (turnStartTimestamp === undefined)
        return files;
    const subagentFiles = listSubagentFilesOfTurn(transcriptPath, turnStartTimestamp);
    for (let i = 0; i < subagentFiles.length; i++)
        files.push(subagentFiles[i]);
    return files;
}

function listEditedFilePaths(input: StopInput): string[] {
    if (typeof input.agent_transcript_path === "string")
        return listSubagentEditedFiles(input.agent_transcript_path);
    return listMainEditedFiles(input.transcript_path);
}

export function listEditedTypeScriptFiles(input: StopInput): Set<string> {
    const files = listEditedFilePaths(input);
    const editedTypeScriptFiles = new Set<string>();
    for (let i = 0; i < files.length; i++) {
        const isTypeScript = isTypeScriptFile(files[i]);
        if (isTypeScript)
            editedTypeScriptFiles.add(resolve(input.cwd, files[i]));
    }
    return editedTypeScriptFiles;
}

export function getStateKeyPath(input: StopInput): string {
    if (typeof input.agent_transcript_path === "string")
        return input.agent_transcript_path;
    return input.transcript_path;
}
