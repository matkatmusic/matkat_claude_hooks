import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { findBashWrittenDebtCheckedPaths } from "./debtFiles.ts";
import { findErroredToolUseIds } from "./debtErroredResults.ts";
import type { ToolUseBlock } from "./debtTranscript.ts";

interface TranscriptEntry { type?: string; cwd?: unknown; timestamp?: string; message?: { role?: string; content?: unknown } }

function isAgentTranscriptName(name: string): boolean {
    const hasAgentPrefix = name.startsWith("agent-");
    const hasJsonlSuffix = name.endsWith(".jsonl");
    return hasAgentPrefix && hasJsonlSuffix;
}

function getCwdOrPrevious(entry: TranscriptEntry, previousCwd: string | undefined): string | undefined {
    const hasCwd = typeof entry.cwd === "string";
    if (hasCwd)
        return entry.cwd as string;
    return previousCwd;
}

function findEditedFilePathsInBlock(block: ToolUseBlock, lastSeenCwd: string | undefined): string[] {
    const isBashName = block.name === "Bash";
    if (isBashName)
        return findBashWrittenDebtCheckedPaths(block.input?.command as string, lastSeenCwd as string);
    const isEditName = block.name === "Edit";
    const isWriteName = block.name === "Write";
    const isNotebookEditName = block.name === "NotebookEdit";
    const isEditLikeTool = isEditName || isWriteName || isNotebookEditName;
    if (!isEditLikeTool)
        return [];
    const filePath = block.input?.file_path;
    if (!filePath)
        return [];
    return [filePath];
}

function findEditedFilePathsInBlocks(blocks: ToolUseBlock[], erroredIds: Set<string>, lastSeenCwd: string | undefined): string[] {
    const files: string[] = [];
    for (const block of blocks) {
        const isToolUse = block.type === "tool_use";
        if (!isToolUse)
            continue;
        const wasRejected = erroredIds.has(block.id as string);
        if (wasRejected)
            continue;
        files.push(...findEditedFilePathsInBlock(block, lastSeenCwd));
    }
    return files;
}

function findEditedFilePathsInEntry(entry: TranscriptEntry, erroredIds: Set<string>, turnStartTimestamp: string, lastSeenCwd: string | undefined): string[] {
    const isAssistantType = entry.type === "assistant";
    const isAssistantBlob = entry.type === "api-request-blob" && entry.message?.role === "assistant";
    const isAssistant = isAssistantType || isAssistantBlob;
    if (!isAssistant)
        return [];
    const isAtOrAfterTurnStart = isAssistantBlob || (entry.timestamp as string) >= turnStartTimestamp;
    if (!isAtOrAfterTurnStart)
        return [];
    const messageContent = entry.message?.content;
    const isContentArray = Array.isArray(messageContent);
    if (!isContentArray)
        return [];
    return findEditedFilePathsInBlocks(messageContent as ToolUseBlock[], erroredIds, lastSeenCwd);
}

function findEditedFilePathsInTranscript(content: string, turnStartTimestamp: string): string[] {
    const files: string[] = [];
    const lines = content.split("\n");
    const erroredIds = findErroredToolUseIds(lines);
    let lastSeenCwd: string | undefined = undefined;
    for (const line of lines) {
        if (!line)
            continue;
        const entry: TranscriptEntry = JSON.parse(line);
        lastSeenCwd = getCwdOrPrevious(entry, lastSeenCwd);
        files.push(...findEditedFilePathsInEntry(entry, erroredIds, turnStartTimestamp, lastSeenCwd));
    }
    return files;
}

export function findSubagentEditedFilePaths(subagentsDir: string, turnStartTimestamp: string): string[] {
    const files: string[] = [];
    const hasSubagentsDir = existsSync(subagentsDir);
    if (!hasSubagentsDir)
        return files;
    for (const name of readdirSync(subagentsDir)) {
        const isTranscriptName = isAgentTranscriptName(name);
        if (!isTranscriptName)
            continue;
        const content = readFileSync(join(subagentsDir, name), "utf8");
        files.push(...findEditedFilePathsInTranscript(content, turnStartTimestamp));
    }
    return files;
}
