#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { isBashContentWrite } from "../shared/bashContentWrite.ts";
// PreToolUse: blocks Bash commands that write file content, in every session. Use Edit/Write instead.

// Both patterns now live in ../shared/bashContentWrite.ts

function printDenyDecision(): void {
    console.log(
        JSON.stringify({
            hookSpecificOutput: {
                hookEventName: "PreToolUse",
                permissionDecision: "deny",
                permissionDecisionReason: "Use the Edit/Write tools to modify files. Do not use Bash (sed, cat >, heredocs, tee, python -c) to write files. The debt-ratchet and style hooks only watch Edit/Write.",
            },
        }),
    );
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const isBash = input.tool_name === "Bash";
    const isContentWrite = isBashContentWrite(input.tool_input?.command ?? "");
    const shouldDeny = isBash && isContentWrite;
    if (shouldDeny) {
        printDenyDecision();
    }
}

if (import.meta.main) {
    main();
}
