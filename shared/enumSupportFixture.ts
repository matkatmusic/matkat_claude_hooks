#!/usr/bin/env bun
import { readFileSync } from "node:fs";

enum RunMode {
    Fast = "fast",
    Slow = "slow",
}

function main(): void {
    const payload = JSON.parse(readFileSync(0, "utf8"));
    const runMode = payload.mode === "fast" ? RunMode.Fast : RunMode.Slow;
    console.log(runMode);
}

if (import.meta.main) {
    main();
}
