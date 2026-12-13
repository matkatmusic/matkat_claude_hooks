import { readFileSync, existsSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { findEditedFilePaths } from "../shared/debtTranscript.ts";
import { findSubagentEditedFilePaths } from "../shared/debtSubagentTranscript.ts";
import { filterUniqueDebtCheckedFiles } from "../shared/debtFiles.ts";
import { computeDebt, type FileDebt } from "./debtCompute.ts";
import { isPythonTestFile } from "./debtPythonTestFile.ts";

export interface StopHookInput {
    settings?: Record<string, string>;
    session_id: string;
    stop_hook_active?: boolean;
    agent_transcript_path?: string;
    agent_id?: string;
    transcript_path: string;
    hook_event_name: string;
}

function collectSubagentEditedFiles(transcriptPath: string, turnStartTimestamp: string): string[] {
    const transcriptDir = dirname(transcriptPath);
    const sessionId = basename(transcriptPath, ".jsonl");
    const subagentsDir = join(transcriptDir, sessionId, "subagents");
    return findSubagentEditedFilePaths(subagentsDir, turnStartTimestamp);
}

function collectEditedFiles(input: StopHookInput): string[] {
    if (typeof input.agent_transcript_path === "string") {
        const hasAgentTranscript = existsSync(input.agent_transcript_path);
        if (!hasAgentTranscript)
            process.exit(0);
        return findEditedFilePaths(readFileSync(input.agent_transcript_path, "utf8")).files;
    }
    const turn = findEditedFilePaths(readFileSync(input.transcript_path, "utf8"));
    const files = turn.files;
    const turnStartTimestamp = turn.turnStartTimestamp;
    const hasTurnStart = turnStartTimestamp !== undefined;
    if (hasTurnStart)
        files.push(...collectSubagentEditedFiles(input.transcript_path, turnStartTimestamp));
    return files;
}

function removeDeletedFiles(files: string[]): void {
    for (let i = files.length - 1; i >= 0; i--) {
        const isDeleted = !existsSync(files[i]);
        if (isDeleted)
            files.splice(i, 1);
    }
}

function computeFileDebts(files: string[]): FileDebt[] {
    const debts: FileDebt[] = [];
    const uniqueFiles = filterUniqueDebtCheckedFiles(files);
    for (let i = 0; i < uniqueFiles.length; i++) {
        const debt = computeDebt(uniqueFiles[i]);
        if (!debt)
            continue;
        debts.push(debt);
    }
    return debts;
}

// function collectTestFiles(files: string[]): string[] {
export function collectTestFiles(files: string[]): string[] {
    const testFiles: string[] = [];
    for (let i = 0; i < files.length; i++) {
        const isDotTestFile = files[i].endsWith(".test.ts");
        const isSpecFile = files[i].endsWith(".spec.ts");
        const isPythonTest = isPythonTestFile(files[i]);
        // const isTestFile = isDotTestFile || isSpecFile;
        const isTestFile = isDotTestFile || isSpecFile || isPythonTest;
        const alreadyAdded = testFiles.includes(files[i]);
        const isNewTestFile = isTestFile && !alreadyAdded;
        if (isNewTestFile)
            testFiles.push(files[i]);
    }
    return testFiles;
}

function buildTestFileDebts(testFiles: string[]): FileDebt[] {
    const testFileDebts: FileDebt[] = [];
    for (let i = 0; i < testFiles.length; i++) {
        const testSource = readFileSync(testFiles[i], "utf8");
        const trimmedSource = testSource.trimEnd();
        const lineCount = trimmedSource.split("\n").length;
        testFileDebts.push({ file: testFiles[i], current: 0, lines: [], reformatted: false, lineCount, missingTest: false, misnamedFunctionNames: [] });
    }
    return testFileDebts;
}

export function collectTurnDebts(input: StopHookInput): FileDebt[] {
    const files = collectEditedFiles(input);
    removeDeletedFiles(files);
    const debts = computeFileDebts(files);
    // debts.push(...buildTestFileDebts(collectTestFiles(files)));
    debts.push(...buildTestFileDebts(collectTestFiles(filterUniqueDebtCheckedFiles(files))));
    return debts;
}
