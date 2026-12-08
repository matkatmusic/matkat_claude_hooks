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
