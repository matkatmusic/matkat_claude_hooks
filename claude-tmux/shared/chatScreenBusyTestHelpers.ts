// test-helpers

// the footers come from real tmux captures
export function getBusyFooter(): string {
    return "  Prompt cache [resets in: 00:59:28]\n  ⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt · ctrl+t to hide tas…";
}

export function getIdleFooter(): string {
    return "  Prompt cache [resets in: 00:59:28]\n  ⏵⏵ auto mode on (shift+tab to cycle) · ctrl+t to hide tasks";
}

export function getShellFooter(): string {
    return "  Prompt cache [resets in: 00:56:15]\n  ⏵⏵ auto mode on · 1 shell · ctrl+t to hide tasks · ↓ to mana…";
}

export function buildScreen(textAboveInputBox: string, footer: string): string {
    return `${textAboveInputBox}\n──────────\n❯ \n──────────\n${footer}`;
}
