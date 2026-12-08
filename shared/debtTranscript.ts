import { findBashWrittenDebtCheckedPaths } from "./debtFiles.ts";

export interface ToolUseBlock { type?: string; id?: string; name?: string; input?: { file_path?: string; command?: string } }

interface ToolResultBlock { type?: string; tool_use_id?: string; is_error?: boolean }

function addErroredResultIds(blocks: ToolResultBlock[], erroredIds: Set<string>): void {
    for (let b = 0; b < blocks.length; b++) {
        const isToolResult = blocks[b].type === "tool_result";
        const isError = blocks[b].is_error === true;
        const isErroredResult = isToolResult && isError;
        if (isErroredResult)
            erroredIds.add(blocks[b].tool_use_id as string);
    }
}

function isUserEntryWithBlocks(entry: { type?: string; message?: { content?: unknown } }): boolean {
    const isUserLine = entry.type === "user";
    const isContentArray = Array.isArray(entry.message?.content);
    return isUserLine && isContentArray;
}

export function findErroredToolUseIds(lines: string[]): Set<string> {
    const erroredIds = new Set<string>();
    for (let i = 0; i < lines.length; i++) {
        if (!lines[i])
            continue;
        const entry = JSON.parse(lines[i]);
        const isUserWithBlocks = isUserEntryWithBlocks(entry);
        if (!isUserWithBlocks)
            continue;
        addErroredResultIds(entry.message.content, erroredIds);
    }
    return erroredIds;
}

function containsToolResultContent(content: unknown): boolean {
    const isArray = Array.isArray(content);
    if (!isArray)
        return false;
    const blocks = content as { type?: string }[];
    let found = false;
    for (let i = 0; i < blocks.length; i++) {
        const isToolResult = blocks[i].type === "tool_result";
        if (isToolResult)
            found = true;
    }
    return found;
}

export interface EditedTurn { files: string[]; turnStartTimestamp: string | undefined }

function readCwdFromLine(line: string): string | undefined {
    if (!line)
        return undefined;
    const entry = JSON.parse(line);
    const hasCwd = typeof entry.cwd === "string";
    if (!hasCwd)
        return undefined;
    return entry.cwd;
}

function buildCwdAtLine(lines: string[]): (string | undefined)[] {
    const cwdAtLine: (string | undefined)[] = [];
    for (let c = 0; c < lines.length; c++) {
        const lineCwd = readCwdFromLine(lines[c]);
        const previousCwd = cwdAtLine[c - 1];
        cwdAtLine[c] = lineCwd ?? previousCwd;
    }
    return cwdAtLine;
}

function findPromptBoundaryIndex(lines: string[]): number {
    for (let i = lines.length - 1; i >= 0; i--) {
        if (!lines[i])
            continue;
        const entry = JSON.parse(lines[i]);
        const isUserLine = entry.type === "user";
        const hasToolResult = containsToolResultContent(entry.message?.content);
        const isPromptBoundary = isUserLine && !hasToolResult;
        if (isPromptBoundary)
            return i;
    }
    return -1;
}

function readTurnStartTimestamp(lines: string[], boundaryIndex: number): string | undefined {
    const hasBoundary = boundaryIndex >= 0;
    if (!hasBoundary)
        return undefined;
    const entry = JSON.parse(lines[boundaryIndex]);
    return entry.timestamp;
}

function readToolUseBlocks(line: string): ToolUseBlock[] {
    const entry = JSON.parse(line);
    const isAssistantType = entry.type === "assistant";
    const isAssistantBlob = entry.type === "api-request-blob" && entry.message?.role === "assistant";
    const isAssistant = isAssistantType || isAssistantBlob;
    if (!isAssistant)
        return [];
    const content = entry.message?.content;
    const isContentArray = Array.isArray(content);
    if (!isContentArray)
        return [];
    return content;
}

function isEditLikeToolName(name: string | undefined): boolean {
    const isEditName = name === "Edit";
    const isWriteName = name === "Write";
    const isNotebookEditName = name === "NotebookEdit";
    return isEditName || isWriteName || isNotebookEditName;
}

function findEditedPathsInBlock(block: ToolUseBlock, cwd: string): string[] {
    const isBashName = block.name === "Bash";
    if (isBashName)
        return findBashWrittenDebtCheckedPaths(block.input?.command as string, cwd);
    const isEditLikeTool = isEditLikeToolName(block.name);
    if (!isEditLikeTool)
        return [];
    const filePath = block.input?.file_path;
    if (!filePath)
        return [];
    return [filePath];
}

function findEditedPathsInLine(line: string, erroredIds: Set<string>, cwd: string): string[] {
    const blocks = readToolUseBlocks(line);
    const paths: string[] = [];
    for (let b = 0; b < blocks.length; b++) {
        const isToolUse = blocks[b].type === "tool_use";
        if (!isToolUse)
            continue;
        const wasRejected = erroredIds.has(blocks[b].id as string);
        if (wasRejected)
            continue;
        paths.push(...findEditedPathsInBlock(blocks[b], cwd));
    }
    return paths;
}

export function findEditedFilePaths(transcript: string): EditedTurn {
    const lines = transcript.split("\n");
    const erroredIds = findErroredToolUseIds(lines);
    const cwdAtLine = buildCwdAtLine(lines);
    const boundaryIndex = findPromptBoundaryIndex(lines);
    const turnStartTimestamp = readTurnStartTimestamp(lines, boundaryIndex);
    const files: string[] = [];
    for (let i = lines.length - 1; i > boundaryIndex; i--) {
        if (!lines[i])
            continue;
        files.push(...findEditedPathsInLine(lines[i], erroredIds, cwdAtLine[i] as string));
    }
    return { files, turnStartTimestamp };
}
