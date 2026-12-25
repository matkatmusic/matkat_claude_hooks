#!/usr/bin/env bun
// Usage: bun printNameCheckPath.ts. Prints the full path of the program that checks one new name.
import { join } from "node:path";

export function getNameCheckPath(): string {
    return join(import.meta.dirname, "../skills/clear-debt-ratchet/validateProposedName.ts");
}

function main(): void {
    console.log(getNameCheckPath());
}

if (import.meta.main)
    main();
