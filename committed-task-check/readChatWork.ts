import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { basename } from "node:path";

export interface ChatWork {
    editedFiles: Set<string>;
    commitHashWords: string[];
}

interface ToolBlock {
    type?: string;
    id?: string;
    name?: string;
    input?: { command?: string; code?: string; language?: string; file_path?: string; notebook_path?: string };
    tool_use_id?: string;
    is_error?: boolean;
    content?: string | { text?: string }[];
}

interface TranscriptEntry {
    type?: string;
    message?: { content?: string | ToolBlock[] };
}

interface TranscriptToolBlocks {
    toolUses: Map<string, ToolBlock>;
    toolResults: Map<string, ToolBlock>;
}

function getEditToolNames(): Set<string> {
    return new Set(["Edit", "Write", "NotebookEdit"]);
}

function getGitCommitCommandPattern(): RegExp {
    return /\bgit(\s+-[Cc]\s+("[^"]*"|'[^']*'|\S+))*\s+commit(?![\w-])/;
}

function getHashWordPattern(): RegExp {
    return /\b[0-9a-f]{7,40}\b/g;
}

function listSubagentTranscripts(subagentFolder: string): string[] {
    const paths: string[] = [];
    for (const name of readdirSync(subagentFolder, { recursive: true, encoding: "utf8" })) {
        const fileName = basename(name);
        const isAgentFile = fileName.startsWith("agent-");
        if (!isAgentFile)
            continue;
        const isJsonlFile = fileName.endsWith(".jsonl");
        if (!isJsonlFile)
            continue;
        paths.push(`${subagentFolder}/${name}`);
    }
    return paths;
}

function listChatTranscripts(transcriptPath: string): string[] {
    const subagentFolder = `${transcriptPath.replace(/\.jsonl$/, "")}/subagents`;
    const hasSubagentFolder = existsSync(subagentFolder);
    if (!hasSubagentFolder)
        return [transcriptPath];
    return [transcriptPath, ...listSubagentTranscripts(subagentFolder)];
}

function readResultText(result: ToolBlock): string {
    if (typeof result.content === "string")
        return result.content;
    const texts: string[] = [];
    for (const part of result.content ?? [])
        texts.push(part.text ?? "");
    return texts.join("\n");
}

// a commit names the real file, so a path through a link must become the real path
function getRealEditedPath(filePath: string): string {
    const fileExists = existsSync(filePath);
    if (!fileExists)
        return filePath;
    return realpathSync(filePath);
}

function listEntryBlocks(entry: TranscriptEntry): ToolBlock[] {
    const content = entry.message?.content;
    return Array.isArray(content) ? content : [];
}

function addEntryToolBlocks(entry: TranscriptEntry, toolBlocks: TranscriptToolBlocks): void {
    // at Stop time the current turn can exist only as api-request-blob lines
    const isAssistantLine = entry.type === "assistant" || entry.type === "api-request-blob";
    const isUserLine = entry.type === "user";
    const blocks = listEntryBlocks(entry);
    for (const block of blocks) {
        if (isAssistantLine) {
            if (block.type === "tool_use")
                toolBlocks.toolUses.set(block.id as string, block);
        }
        if (isUserLine) {
            if (block.type === "tool_result")
                toolBlocks.toolResults.set(block.tool_use_id as string, block);
        }
    }
}

function readTranscriptToolBlocks(transcriptPath: string): TranscriptToolBlocks {
    const toolBlocks: TranscriptToolBlocks = { toolUses: new Map(), toolResults: new Map() };
    for (const line of readFileSync(transcriptPath, "utf8").split("\n")) {
        if (line === "")
            continue;
        const entry: TranscriptEntry = JSON.parse(line);
        addEntryToolBlocks(entry, toolBlocks);
    }
    return toolBlocks;
}

function addEditedFile(toolUse: ToolBlock, result: ToolBlock | undefined, work: ChatWork): void {
    const wasRefused = result?.is_error === true;
    if (wasRefused)
        return;
    const filePath = toolUse.input?.file_path ?? toolUse.input?.notebook_path;
    if (filePath === undefined)
        return;
    work.editedFiles.add(getRealEditedPath(filePath));
}

function addCommitHashWords(toolUse: ToolBlock, result: ToolBlock | undefined, work: ChatWork): void {
    // ctx_execute code is a command only in the shell language
    const shellCode = toolUse.input?.language === "shell" ? toolUse.input.code : undefined;
    const command = toolUse.input?.command ?? shellCode ?? "";
    const gitCommitCommand = getGitCommitCommandPattern();
    const isGitCommitCommand = gitCommitCommand.test(command);
    if (!isGitCommitCommand)
        return;
    if (result === undefined)
        return;
    // rtk and "git commit -q" print no "[branch hash]" line, so every hash word of the result counts
    const hashWord = getHashWordPattern();
    const resultHashWords = readResultText(result).match(hashWord) ?? [];
    work.commitHashWords.push(...resultHashWords);
}

function addTranscriptWork(transcriptPath: string, work: ChatWork): void {
    const editToolNames = getEditToolNames();
    const { toolUses, toolResults } = readTranscriptToolBlocks(transcriptPath);
    for (const [id, toolUse] of toolUses) {
        const result = toolResults.get(id);
        const isEditTool = editToolNames.has(toolUse.name as string);
        if (isEditTool) {
            addEditedFile(toolUse, result, work);
            continue;
        }
        addCommitHashWords(toolUse, result, work);
    }
}

// The files this chat and its subagents changed, and the hash words their commit commands printed.
export function readChatWork(transcriptPath: string): ChatWork {
    const work: ChatWork = { editedFiles: new Set(), commitHashWords: [] };
    for (const path of listChatTranscripts(transcriptPath))
        addTranscriptWork(path, work);
    return work;
}
