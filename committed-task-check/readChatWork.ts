import { existsSync, realpathSync } from "node:fs";
import { listChatTranscripts, readTranscriptToolBlocks } from "./chatTranscripts.ts";
import type { ToolBlock } from "./chatTranscripts.ts";

export interface ChatWork {
    editedFiles: Set<string>;
    commitHashWords: string[];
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

function addEditedFile(toolUse: ToolBlock, result: ToolBlock | undefined, work: ChatWork): void {
    const wasRefused = result?.is_error === true;
    if (wasRefused)
        return;
    const filePath = toolUse.input?.file_path ?? toolUse.input?.notebook_path;
    if (filePath === undefined)
        return;
    work.editedFiles.add(getRealEditedPath(filePath));
}

function getToolUseCommand(toolUse: ToolBlock): string {
    // ctx_execute code is a command only in the shell language
    const shellCode = toolUse.input?.language === "shell" ? toolUse.input.code : undefined;
    return toolUse.input?.command ?? shellCode ?? "";
}

function addCommitHashWords(toolUse: ToolBlock, result: ToolBlock | undefined, work: ChatWork): void {
    const command = getToolUseCommand(toolUse);
    const gitCommitCommand = getGitCommitCommandPattern();
    const isGitCommitCommand = gitCommitCommand.test(command);
    if (!isGitCommitCommand)
        return;
    if (result === undefined)
        return;
    // rtk and "git commit -q" print no "[branch hash]" line, so every hash word of the result counts
    const hashWord = getHashWordPattern();
    const resultHashWords = readResultText(result).match(hashWord);
    const hasResultHashWords = resultHashWords !== null;
    if (!hasResultHashWords)
        return;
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
