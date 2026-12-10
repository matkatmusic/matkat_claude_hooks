function getVaguePattern(): RegExp {
    return /\b(fix|improve|clean ?up|make (it|this) better|optimi[sz]e|refactor|tidy|polish|streamline|sort out|deal with|rework|redo|handle)\b/;
}

function getOptOutPattern(): RegExp {
    return /\bjdi\b|just do it|no questions/;
}

function getApprovalPattern(): RegExp {
    return /^(yes|yep|yeah|sure|ok(ay)?|do it|do both|both|go ahead|proceed|sounds good|ship it|lgtm)\b/;
}

// Slash commands and ! passthroughs are already explicit.
function isPassthroughPrompt(trimmed: string): boolean {
    const startsWithSlash = trimmed.startsWith("/");
    const startsWithBang = trimmed.startsWith("!");
    const isTaskNotification = trimmed.startsWith("<task-notification>");
    const isAgentMessage = trimmed.startsWith("Another Claude session sent a message:");
    return startsWithSlash || startsWithBang || isTaskNotification || isAgentMessage;
}

function isSilentPrompt(trimmed: string, lower: string): boolean {
    const isPassthrough = isPassthroughPrompt(trimmed);
    if (isPassthrough)
        return true;
    const isOptOut = getOptOutPattern().test(lower);
    if (isOptOut)
        return true;
    return lower === "yes";
}

// Other short replies answer a question ("option A"): stay silent.
function isShortClearPrompt(trimmed: string, lower: string): boolean {
    const vague = getVaguePattern().test(lower);
    const words = trimmed.split(/\s+/).length;
    if (words <= 3) {
        if (!vague)
            return true;
    }
    return false;
}

export function isAmbiguous(prompt: string): boolean {
    const trimmed = prompt.trim();
    if (!trimmed)
        return false;
    const lower = trimmed.toLowerCase();
    const isSilent = isSilentPrompt(trimmed, lower);
    if (isSilent)
        return false;
    // Approving work is where unstated implementation choices get made.
    const isApproval = getApprovalPattern().test(lower);
    if (isApproval)
        return true;
    const isShortAndClear = isShortClearPrompt(trimmed, lower);
    return !isShortAndClear;
}
