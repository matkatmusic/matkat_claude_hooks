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

const EDIT_TOOL_NAMES = new Set(["Edit", "Write", "NotebookEdit"]);
const GIT_COMMIT_COMMAND = /\bgit(\s+-[Cc]\s+("[^"]*"|'[^']*'|\S+))*\s+commit(?![\w-])/;
const HASH_WORD = /\b[0-9a-f]{7,40}\b/g;

function listChatTranscripts(transcriptPath: string): string[] {
    const paths = [transcriptPath];
    const subagentFolder = `${transcriptPath.replace(/\.jsonl$/, "")}/subagents`;
    if (!existsSync(subagentFolder))
        return paths;
    for (const name of readdirSync(subagentFolder, { recursive: true, encoding: "utf8" })) {
        const fileName = basename(name);
        if (!fileName.startsWith("agent-"))
            continue;
        if (!fileName.endsWith(".jsonl"))
            continue;
        paths.push(`${subagentFolder}/${name}`);
    }
    return paths;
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
function resolveEditedPath(filePath: string): string {
    if (!existsSync(filePath))
        return filePath;
    return realpathSync(filePath);
}

function addTranscriptWork(transcriptPath: string, work: ChatWork): void {
    const toolUses = new Map<string, ToolBlock>();
    const toolResults = new Map<string, ToolBlock>();
    for (const line of readFileSync(transcriptPath, "utf8").split("\n")) {
        if (line === "")
            continue;
        const entry = JSON.parse(line);
        // at Stop time the current turn can exist only as api-request-blob lines
        const isAssistantLine = entry.type === "assistant" || entry.type === "api-request-blob";
        const isUserLine = entry.type === "user";
        const blocks: ToolBlock[] = Array.isArray(entry.message?.content) ? entry.message.content : [];
        for (const block of blocks) {
            if (isAssistantLine) {
                if (block.type === "tool_use")
                    toolUses.set(block.id as string, block);
            }
            if (isUserLine) {
                if (block.type === "tool_result")
                    toolResults.set(block.tool_use_id as string, block);
            }
        }
    }
    for (const [id, toolUse] of toolUses) {
        const result = toolResults.get(id);
        if (EDIT_TOOL_NAMES.has(toolUse.name as string)) {
            const wasRefused = result?.is_error === true;
            const filePath = toolUse.input?.file_path ?? toolUse.input?.notebook_path;
            if (!wasRefused) {
                if (filePath !== undefined)
                    work.editedFiles.add(resolveEditedPath(filePath));
            }
            continue;
        }
        // ctx_execute code is a command only in the shell language
        const shellCode = toolUse.input?.language === "shell" ? toolUse.input.code : undefined;
        const command = toolUse.input?.command ?? shellCode ?? "";
        if (!GIT_COMMIT_COMMAND.test(command))
            continue;
        if (result === undefined)
            continue;
        // rtk and "git commit -q" print no "[branch hash]" line, so every hash word of the result counts
        work.commitHashWords.push(...(readResultText(result).match(HASH_WORD) ?? []));
    }
}

// The files this chat and its subagents changed, and the hash words their commit commands printed.
export function readChatWork(transcriptPath: string): ChatWork {
    const work: ChatWork = { editedFiles: new Set(), commitHashWords: [] };
    for (const path of listChatTranscripts(transcriptPath))
        addTranscriptWork(path, work);
    return work;
}
