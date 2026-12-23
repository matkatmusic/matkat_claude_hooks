#!/usr/bin/env bun
// Usage: bun closeHelperPanes.ts <sessionName>. Closes each helper pane. The overseer chat stays.
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { listHelperPanes } from "./helperPanes.ts";

function main(): void {
    const sessionName = process.argv[2];
    if (sessionName === undefined)
        throw new Error("Usage: bun closeHelperPanes.ts <sessionName>");
    for (const helperPane of listHelperPanes(sessionName)) {
        // a chat that the pool tried to close stays open by user ruling
        if (helperPane.exitState !== undefined)
            console.log(`left open: "${helperPane.chatName}" did not close after /exit (${helperPane.exitState})`);
        else
            tmux_lib.run(["tmux", "kill-pane", "-t", helperPane.pane], { capture_output: true, text: true, check: true });
    }
}

if (import.meta.main)
    main();
