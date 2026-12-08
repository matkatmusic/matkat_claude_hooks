function getSkillNames(): string[] {
    return ["ponytail:ponytail", "ponytail"];
}

function getCommandNames(): string[] {
    return ["/ponytail:ponytail", "/ponytail"];
}

export interface SkillToolInput { skill?: string; args?: unknown }

function isUltraArgs(args: unknown): boolean {
    if (typeof args !== "string")
        return false;
    return args.trim().toLowerCase() === "ultra";
}

export function isPonytailUltraSkillCall(toolName: string, toolInput: SkillToolInput | undefined): boolean {
    if (toolName !== "Skill")
        return false;
    const isPonytailSkill = getSkillNames().includes(toolInput?.skill ?? "");
    if (!isPonytailSkill)
        return false;
    return isUltraArgs(toolInput?.args);
}

export function isPonytailUltraTypedPrompt(prompt: string): boolean {
    const trimmedPrompt = prompt.trim();
    const firstSpace = trimmedPrompt.search(/\s/);
    const hasArgs = firstSpace !== -1;
    if (!hasArgs)
        return false;
    const commandName = trimmedPrompt.slice(0, firstSpace);
    const isPonytailCommand = getCommandNames().includes(commandName);
    if (!isPonytailCommand)
        return false;
    return isUltraArgs(trimmedPrompt.slice(firstSpace));
}

function isUltraTypedCommandLine(line: string): boolean {
    for (const commandName of getCommandNames()) {
        const isTypedPonytailCommand = line.includes(`<command-name>${commandName}</command-name>`);
        if (!isTypedPonytailCommand)
            continue;
        const argsMatch = line.match(/<command-args>([^<]*)<\/command-args>/);
        const hasArgs = argsMatch !== null;
        if (!hasArgs)
            continue;
        const isUltraCommand = isUltraArgs(argsMatch[1]);
        if (isUltraCommand)
            return true;
    }
    return false;
}

function isUltraSkillCallLine(line: string): boolean {
    const mightBeSkillCall = line.includes('"name":"Skill"');
    if (!mightBeSkillCall)
        return false;
    const entry = JSON.parse(line);
    const blocks = Array.isArray(entry.message?.content) ? entry.message.content : [];
    for (const block of blocks) {
        const isToolUse = block.type === "tool_use";
        if (!isToolUse)
            continue;
        const isUltraSkillCall = isPonytailUltraSkillCall(block.name, block.input);
        if (isUltraSkillCall)
            return true;
    }
    return false;
}

export function isPonytailUltraInTranscript(transcript: string): boolean {
    for (const line of transcript.split("\n")) {
        if (!line)
            continue;
        const isUltraTypedCommand = isUltraTypedCommandLine(line);
        if (isUltraTypedCommand)
            return true;
        const isUltraSkillCall = isUltraSkillCallLine(line);
        if (isUltraSkillCall)
            return true;
    }
    return false;
}
