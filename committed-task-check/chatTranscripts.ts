import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";

export interface ToolBlock {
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

export function listChatTranscripts(transcriptPath: string): string[] {
    const subagentFolder = `${transcriptPath.replace(/\.jsonl$/, "")}/subagents`;
    const hasSubagentFolder = existsSync(subagentFolder);
    if (!hasSubagentFolder)
        return [transcriptPath];
    return [transcriptPath, ...listSubagentTranscripts(subagentFolder)];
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

export function readTranscriptToolBlocks(transcriptPath: string): TranscriptToolBlocks {
    const toolBlocks: TranscriptToolBlocks = { toolUses: new Map(), toolResults: new Map() };
    for (const line of readFileSync(transcriptPath, "utf8").split("\n")) {
        if (line === "")
            continue;
        const entry: TranscriptEntry = JSON.parse(line);
        addEntryToolBlocks(entry, toolBlocks);
    }
    return toolBlocks;
}
