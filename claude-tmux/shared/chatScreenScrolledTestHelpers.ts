// test-helpers A real 37x17 screen of a chat whose input box is scrolled, and normal screens.

export function getHandoffCommand(): string {
    return "/matkat-hooks:handoff-state Write the handoff file to exactly this path: /Users/examplepersona/Programming/dotfiles/.idleState/2026-12-22-1153-379e552d.json";
}

// Captured from a live chat. The user name is changed to another name of the same length.
export function getScrolledScreenLines(): string[] {
    return [...getChatTextLines(), ...getScrolledBoxLines()];
}

function getChatTextLines(): string[] {
    return [
        "  uses, including your live ones. I", "  did not run the team tests. The", "  next full test run covers them.", "",
        "✻ Sautéed for 2m 29s · done 3:52 PM",
        "",
        "  627/675 tasks done · 4 in progress",
        "  ◼ Run the stranger test…",
        "  ◼ Run the stranger test…",
        "  ◼ Explain why claude_ho…",
        "  … +672 tasks (1 in progress, 44",
        "  open, 627 done)",
        "  new task? /clear to save 703.5k …",
    ];
}

function getScrolledBoxLines(): string[] {
    return [
        "─── ↑ 5 more  debt-ratchet more fi… ─",
        "  path: /Users/examplepersona/Progr",
        "  amming/dotfiles/.idleState/2026-1",
        "  2-22-1153-379e552d.json",
    ];
}

export function buildBoxScreen(boxLine: string): string {
    return `some output\n\n─── debt-ratchet more fi… ─\n${boxLine}\n─────────────────\n  ? for shortcuts`;
}
