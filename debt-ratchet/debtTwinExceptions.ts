// Functions that must keep one name in more than one place: <repo root>/.claude_hooks/debt-ratchet/twinExceptions.json.
import { existsSync, readFileSync } from "node:fs";

export interface TwinException { name: string; file: string; line: number }

export function getTwinExceptionsPath(repoRoot: string): string {
    // return `${repoRoot}/.claude/twinExceptions.json`;
    return `${repoRoot}/.claude_hooks/debt-ratchet/twinExceptions.json`;
}

function isLocation(location: unknown): boolean {
    const record = location as { file?: unknown; line?: unknown } | null;
    const hasFile = typeof record?.file === "string";
    return hasFile && Number.isInteger(record?.line);
}

function validateTwinEntry(entry: unknown, path: string): void {
    const record = entry as { functionName?: unknown; locations?: unknown } | null;
    const problem = `${path} must be a list of { "functionName": "<name>", "locations": [ { "file": "<path>", "line": <line> } ] }, not: ${JSON.stringify(entry)}`;
    const hasName = typeof record?.functionName === "string";
    if (!hasName || !Array.isArray(record.locations))
        throw new Error(problem);
    for (const location of record.locations) {
        if (!isLocation(location))
            throw new Error(problem);
    }
}

// one item for each location; no file is the same as an empty list
export function listTwinExceptions(repoRoot: string): TwinException[] {
    const path = getTwinExceptionsPath(repoRoot);
    if (!existsSync(path))
        return [];
    const entries = JSON.parse(readFileSync(path, "utf8"));
    if (!Array.isArray(entries))
        throw new Error(`${path} must be a list`);
    const exceptions: TwinException[] = [];
    for (const entry of entries) {
        validateTwinEntry(entry, path);
        for (const { file, line } of entry.locations)
            exceptions.push({ name: entry.functionName, file, line });
    }
    return exceptions;
}

export function buildTwinKey(name: string, file: string, line: number): string {
    return `${file}:${line} ${name}`;
}
