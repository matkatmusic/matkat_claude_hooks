// The kept tests of earlier runs, saved in git.
import { existsSync, readFileSync } from "node:fs";
import type { TestRecord } from "./listTests.ts";

export interface KeptTest {
    test: string;
    fingerprint: string;
    reason: string;
}

export function getKeptLogPath(repoRoot: string): string {
    return `${repoRoot}/.claude/prune-tests-kept.json`;
}

export function readKeptLog(repoRoot: string): KeptTest[] {
    const logPath = getKeptLogPath(repoRoot);
    const hasLog = existsSync(logPath);
    if (!hasLog)
        return [];
    return JSON.parse(readFileSync(logPath, "utf8"));
}

export function formatKeptKey(title: string, fingerprint: string): string {
    return JSON.stringify([title, fingerprint]);
}

export function filterUncheckedTests(tests: TestRecord[], keptTests: KeptTest[]): TestRecord[] {
    const keptKeys = new Set<string>();
    for (const keptTest of keptTests)
        keptKeys.add(formatKeptKey(keptTest.test, keptTest.fingerprint));
    const uncheckedTests: TestRecord[] = [];
    for (const record of tests) {
        const isKept = keptKeys.has(formatKeptKey(record.title, record.fingerprint));
        if (!isKept)
            uncheckedTests.push(record);
    }
    return uncheckedTests;
}
