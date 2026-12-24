// test-helpers Builds the twin debt lines of a sameFunctionName job.
import { createRepo } from "../../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { readDebtLogFile } from "../readDebtLogFile.ts";
import { sortDebtIntoQueues } from "./sortDebt.ts";
import { readJobs, writeJobs } from "./workFiles.ts";

export function buildTwinLine(filePath: string, name = "get_user_name"): string {
    // the queue line has no line number: sortDebt removes it
    return `${filePath}: Two functions have the name \`${name}\`. The other is at twin.ts:1. Give this function a name that no other function has.`;
}

// the real scan of the repo writes the debt log, and the real sort writes the queues
export function scanAndSortTwinRepo(): string {
    const twin = "export function getValue(): number {\n    return 1;\n}\n";
    const repo = createRepo({ "twinA.ts": twin, "twinB.ts": twin, ".gitignore": ".claude_hooks/\n" });
    const scan = executeDebtCommand("findDebtLog.ts", [repo, "fix"]);
    const { log, maxFileLines } = readDebtLogFile(scan.stdout.trim());
    executeDebtCommand("pool/attentionList.ts", ["start", repo]);
    sortDebtIntoQueues(repo, log, maxFileLines);
    return repo;
}

export function getTwoTwinsInOneFile(): string {
    return "export function readFirst(): number {\n    function getValue(): number {\n        return 1;\n    }\n    return getValue();\n}\nexport function readSecond(): number {\n    function getValue(): number {\n        return 2;\n    }\n    return getValue();\n}\n";
}

// a real job of this type holds twin lines only
export function setTwinLines(repo: string, name: string): void {
    const jobs = readJobs(repo);
    for (const job of jobs)
        job.lines = [buildTwinLine(job.filePath, name)];
    writeJobs(repo, jobs);
}
