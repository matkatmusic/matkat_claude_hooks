import { readFileSync } from "node:fs";

export class BlockParentEditsConstants {
    private static instance: BlockParentEditsConstants | undefined;

    public readonly opusMajorVersion = /^claude-opus-(\d{1,2})(?!\d)/;
    public readonly savedEditMaxAgeMs = 24 * 60 * 60 * 1000;

    private constructor() {}

    public static getInstance(): BlockParentEditsConstants {
        if (!BlockParentEditsConstants.instance)
            BlockParentEditsConstants.instance = new BlockParentEditsConstants();
        return BlockParentEditsConstants.instance;
    }
}

interface TranscriptModelEntry {
    type?: string;
    message?: { model?: string };
    attachment?: { type?: string; identity?: { modelId?: string } };
}

function readModelFromTranscriptEntry(entry: TranscriptModelEntry): string {
    if (entry.type === "assistant")
        return entry.message?.model ?? "";
    if (entry.type === "attachment")
        if (entry.attachment?.type === "model")
            return entry.attachment.identity?.modelId ?? "";
    return "";
}

function readLastModelFromTranscript(transcriptPath: string): string {
    const lines = readFileSync(transcriptPath, "utf8").split("\n");
    let model = "";
    for (let i = 0; i < lines.length; i++) {
        if (!lines[i])
            continue;
        const entry: TranscriptModelEntry = JSON.parse(lines[i]);
        const entryModel = readModelFromTranscriptEntry(entry);
        if (entryModel)
            model = entryModel;
    }
    return model;
}

export function isBlockedParentModel(transcriptPath: string): boolean {
    const model = readLastModelFromTranscript(transcriptPath);
    if (!model)
        return true;
    const isFable = model.startsWith("claude-fable");
    const opusMatch = model.match(BlockParentEditsConstants.getInstance().opusMajorVersion);
    const isOpusFiveOrLater = opusMatch !== null && Number(opusMatch[1]) >= 5;
    return isFable || isOpusFiveOrLater;
}
