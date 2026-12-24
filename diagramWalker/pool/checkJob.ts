#!/usr/bin/env bun
// Usage: bun checkJob.ts <repoFolder> <walkName> <jobFailureReason>. Exit 0. Prints only the failures of the open job of the walk.
import { spawnSync } from "node:child_process";
// import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { readRealPathIfPresent, readStatsIfPresent } from "../../skills/clear-debt-ratchet/listedFiles.ts";
import { basename, dirname, join, relative } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { RuleGroup, type CheckItem } from "../../skills/clear-debt-ratchet/checkBatch.ts";
import { findExistingTestPath } from "../../skills/clear-debt-ratchet/findTestPath.ts";
import { buildImporterMap } from "../../skills/clear-debt-ratchet/importerMap.ts";
import { getOwnerFolder, getRootPython, readPythonRunners, type PythonRunners } from "../../skills/clear-debt-ratchet/pythonRunners.ts";
import { getProjectPython, PythonRunner } from "../../skills/clear-debt-ratchet/pythonTestCommands.ts";
import { listSubmodules } from "../../skills/clear-debt-ratchet/submoduleTests.ts";
import { getWorkTypeOfLine, WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { listFailingTestLines, listPythonFailingTestLines } from "../listFailingTests.ts";
// import { listHandRenameLines } from "./listNameFacts.ts";
import { trimFailureOutput } from "./printWorkInstructions.ts";
import { readJobs, type Job } from "./workFiles.ts";

interface DebtFailures { lines: string[]; hasParseError: boolean }

export function formatFailureLines(failures: string[]): string[] {
    const lines: string[] = [];
    for (const failure of failures)
        lines.push(failure.replace(/\s*\n\s*/g, " ").slice(0, 200));
    if (lines.length <= 10)
        return lines;
    return [...lines.slice(0, 9), `and ${lines.length - 9} more`];
}

function findOpenJob(repoFolder: string, walkName: string): Job {
    for (const job of readJobs(repoFolder)) {
        const isOfWalk = job.walkName === walkName;
        if (isOfWalk && !job.isReleased)
            return job;
    }
    throw new Error(`There is no open job of the walk ${walkName}.`);
}

function listPathsOfOtherJobs(repoFolder: string, walkName: string): Set<string> {
    const paths = new Set<string>();
    for (const job of readJobs(repoFolder)) {
        const isOtherOpenJob = job.walkName !== walkName && !job.isReleased;
        if (!isOtherOpenJob)
            continue;
        for (const path of [job.filePath, ...job.heldPaths]) {
            // if (existsSync(path))
            //     paths.add(realpathSync.native(path));
            const realPath = readRealPathIfPresent(path);
            if (realPath !== undefined)
                paths.add(realPath);
        }
    }
    return paths;
}

function findHelperPath(testPath: string): string {
    const testHelperPath = testPath.replace(/\.test\.ts$/, "TestHelpers.ts");
    const specHelperPath = testHelperPath.replace(/\.spec\.ts$/, "SpecHelpers.ts");
    return specHelperPath.replace(/\/test_([^/]*)\.py$/, "/$1TestHelpers.py");
}

// function isChangedSince(path: string, seconds: number): boolean {
//     return statSync(path).mtimeMs >= seconds * 1000;
// }
// a path that is gone did not change
function isChangedSince(path: string, seconds: number): boolean {
    const stats = readStatsIfPresent(path);
    if (stats === undefined)
        return false;
    return stats.mtimeMs >= seconds * 1000;
}

function listChangedPaths(paths: string[], seconds: number): string[] {
    const changedPaths: string[] = [];
    for (const path of paths) {
        // if (!existsSync(path))
        // continue;
        if (isChangedSince(path, seconds))
            changedPaths.push(path);
    }
    return changedPaths;
}

function listCandidatePaths(job: Job): string[] {
    const paths = [job.filePath, ...listChangedPaths(job.heldPaths, job.sentAtSeconds)];
    const testPath = existsSync(job.filePath) ? findExistingTestPath(job.filePath) : undefined;
    if (testPath !== undefined)
        paths.push(testPath, findHelperPath(testPath));
    return paths;
}

function listUntrackedPaths(folder: string): string[] {
    const run = spawnSync("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd: folder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.status !== 0)
        throw new Error(`git ls-files gave exit code ${run.status}:\n${run.stderr}`);
    const paths: string[] = [];
    for (const name of run.stdout.split("\0")) {
        if (name !== "")
            paths.push(join(folder, name));
    }
    return paths;
}

function isTiedByImport(path: string, jobFiles: Set<string>, importerMap: Map<string, Set<string>>): boolean {
    for (const jobFile of jobFiles) {
        const importsJobFile = importerMap.get(jobFile)?.has(path);
        const isImportedByJobFile = importerMap.get(path)?.has(jobFile);
        if (importsJobFile || isImportedByJobFile)
            return true;
    }
    return false;
}

// One pass over the new files. Tells if a file joined the job.
function addTiedPaths(paths: string[], jobFiles: Set<string>, heldByOthers: Set<string>, importerMap: Map<string, Set<string>>): boolean {
    let didAdd = false;
    for (const path of paths) {
        const isOpen = !jobFiles.has(path) && !heldByOthers.has(path);
        if (!isOpen)
            continue;
        if (!isTiedByImport(path, jobFiles, importerMap))
            continue;
        jobFiles.add(path);
        didAdd = true;
    }
    return didAdd;
}

// A split by hand records no new file, so imports find them.
// ponytail: a test file split has no import tie; the full run of the round finds it.
function addSplitFiles(job: Job, jobFiles: Set<string>, heldByOthers: Set<string>): void {
    // const jobFolder = realpathSync.native(dirname(job.filePath));
    const jobFolder = readRealPathIfPresent(dirname(job.filePath));
    // a removed folder holds no new file
    if (jobFolder === undefined)
        return;
    const newPaths = listChangedPaths(listUntrackedPaths(jobFolder), job.sentAtSeconds);
    const importerMap = buildImporterMap([...jobFiles, ...newPaths]);
    let didAdd = true;
    while (didAdd)
        didAdd = addTiedPaths(newPaths, jobFiles, heldByOthers, importerMap);
}

// Job file, its test and helper files, and changed held paths. No file of another job.
function listJobFiles(job: Job, heldByOthers: Set<string>): string[] {
    const jobFiles = new Set<string>();
    for (const path of listCandidatePaths(job)) {
        // if (!existsSync(path))
        // continue;
        // const realPath = realpathSync.native(path);
        const realPath = readRealPathIfPresent(path);
        if (realPath === undefined)
            continue;
        if (!heldByOthers.has(realPath))
            jobFiles.add(realPath);
    }
    if (job.workType === WorkType.LongFile)
        addSplitFiles(job, jobFiles, heldByOthers);
    return [...jobFiles];
}

function listDebtItems(repoFolder: string, files: string[]): CheckItem[] {
    if (files.length === 0)
        return [];
    const checkPath = join(import.meta.dirname, "../../skills/clear-debt-ratchet/checkDebt.ts");
    const run = spawnSync("bun", [checkPath, "--all", "--json", ...files], { cwd: repoFolder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.error)
        throw run.error;
    // Exit 1 means messages. Each other code is a failed check.
    const didCheck = run.status === 0 || run.status === 1;
    if (!didCheck)
        throw new Error(`checkDebt.ts gave exit code ${run.status}:\n${run.stdout}${run.stderr}`);
    return JSON.parse(run.stdout);
}

function isNameJob(workType: WorkType): boolean {
    return [WorkType.FileName, WorkType.SameFunctionName, WorkType.FunctionName].includes(workType);
}

// Debt of a later step stays for that step. The picks of a name job apply later.
function isFailureOfJob(item: CheckItem, workType: WorkType): boolean {
    if (item.group === RuleGroup.Unparsed)
        return true;
    if (isNameJob(workType))
        return false;
    const isAlwaysKept = item.group === RuleGroup.TypeError || item.group === RuleGroup.TestLoss;
    if (isAlwaysKept)
        return true;
    // The rule of a long function has no line count, so its group gives the type.
    if (item.group === RuleGroup.TooLong)
        return workType === WorkType.LongFunction;
    return getWorkTypeOfLine(`${item.path}: ${item.rule}`) === workType;
}

// // A function inside a function has no pick, so the pick programs never repair its name.
// function isHandRenameFailure(item: CheckItem, job: Job, handRenameLines: number[]): boolean {
//     const isNameOfJobFile = job.workType === WorkType.FunctionName && item.path === readRealPathIfPresent(job.filePath);
//     if (!isNameOfJobFile)
//         return false;
//     const itemWorkType = getWorkTypeOfLine(`${item.path}: ${item.rule}`);
//     if (itemWorkType !== WorkType.FunctionName)
//         return false;
//     return handRenameLines.includes(item.line);
// }

// // A file that does not parse has no function places.
// function listJobHandRenameLines(job: Job, items: CheckItem[]): number[] {
//     if (job.workType !== WorkType.FunctionName)
//         return [];
//     for (const item of items) {
//         if (item.group === RuleGroup.Unparsed)
//             return [];
//     }
//     // return listHandRenameLines(realpathSync.native(job.filePath));
//     const realPath = readRealPathIfPresent(job.filePath);
//     if (realPath === undefined)
//         return [];
//     return listHandRenameLines(realPath);
// }

// function listDebtFailures(repoFolder: string, files: string[], workType: WorkType): DebtFailures {
function listDebtFailures(repoFolder: string, files: string[], job: Job): DebtFailures {
    const failures: DebtFailures = { lines: [], hasParseError: false };
    const items = listDebtItems(repoFolder, files);
    // const handRenameLines = listJobHandRenameLines(job, items);
    for (const item of items) {
        if (item.group === RuleGroup.Unparsed)
            failures.hasParseError = true;
        // const isFailure = isFailureOfJob(item, job.workType) || isHandRenameFailure(item, job, handRenameLines);
        if (isFailureOfJob(item, job.workType))
            failures.lines.push(`${relative(repoFolder, item.path)}: ${item.rule} (${item.place})`);
    }
    return failures;
}

// The file itself, its test file, and each file that imports it.
function listRelatedPaths(file: string, importerMap: Map<string, Set<string>>): string[] {
    const paths = [file, ...(importerMap.get(file) ?? [])];
    const testPath = findExistingTestPath(file);
    if (testPath !== undefined)
        paths.push(testPath);
    return paths;
}

function listPythonFiles(files: string[]): string[] {
    const pythonFiles: string[] = [];
    for (const file of files) {
        if (isPythonFile(file))
            pythonFiles.push(file);
    }
    return pythonFiles;
}

function listTestFiles(repoFolder: string, files: string[], heldByOthers: Set<string>): string[] {
    const pythonFiles = listPythonFiles(files);
    if (pythonFiles.length === 0)
        return [];
    const importerMap = buildImporterMap(listPythonFiles(listFilesToScan(repoFolder)));
    const testFiles = new Set<string>();
    for (const file of pythonFiles) {
        for (const path of listRelatedPaths(file, importerMap)) {
            const isTestFile = /^test_.*\.py$/.test(basename(path));
            if (isTestFile && !heldByOthers.has(path))
                testFiles.add(path);
        }
    }
    return [...testFiles];
}

function listFilesByFolder(files: string[]): Map<string, string[]> {
    const filesByFolder = new Map<string, string[]>();
    for (const file of files) {
        const folderFiles = filesByFolder.get(dirname(file)) ?? [];
        folderFiles.push(file);
        filesByFolder.set(dirname(file), folderFiles);
    }
    return filesByFolder;
}

function formatQuotedWords(texts: string[]): string {
    const words: string[] = [];
    for (const text of texts)
        words.push(`"${text}"`);
    return words.join(" ");
}

// pytest takes the files of a folder at once. The plain runner takes one folder and its file names.
function formatRunnerArguments(folder: string, folderFiles: string[], runner: PythonRunner): string {
    if (runner === PythonRunner.Pytest)
        return `-m pytest ${formatQuotedWords(folderFiles)}`;
    const runnerPath = join(import.meta.dirname, "../../shared/runPythonTests.py");
    const names: string[] = [];
    for (const file of folderFiles)
        names.push(basename(file));
    return formatQuotedWords([runnerPath, folder, ...names]);
}

function formatTestCommand(repoFolder: string, owner: string, folder: string, folderFiles: string[], runners: PythonRunners): string {
    const fallbackPython = owner === repoFolder ? "python3" : getRootPython(repoFolder);
    const python = getProjectPython(owner, fallbackPython);
    return `env -C "${owner}" ${python} -B ${formatRunnerArguments(folder, folderFiles, runners[owner])}`;
}

function listTestCommands(repoFolder: string, testFiles: string[]): string[] {
    const submodules = listSubmodules(repoFolder);
    const runners = readPythonRunners(repoFolder, listPythonFiles(listFilesToScan(repoFolder)));
    const commands: string[] = [];
    for (const [folder, folderFiles] of listFilesByFolder(testFiles)) {
        const owner = getOwnerFolder(repoFolder, submodules, folderFiles[0]);
        commands.push(formatTestCommand(repoFolder, owner, folder, folderFiles, runners));
    }
    return commands;
}

interface TestFileRun { output: string; status: number | null; didTimeOut: boolean }

function executeTestCommand(repoFolder: string, command: string): string[] {
    const run = spawnSync("sh", ["-c", command], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.error)
        throw run.error;
    return listPythonRunFailures(repoFolder, { output: `${run.stdout}${run.stderr}`, status: run.status, didTimeOut: false });
}

function listPythonRunFailures(repoFolder: string, run: TestFileRun): string[] {
    const output = run.output;
    const failingLines = listPythonFailingTestLines(output, repoFolder);
    // A test file with no test fails the plain runner and pytest, and it is no failure.
    const hasNoTest = /^Ran 0 tests|no tests ran/m.test(output);
    const didNotRun = run.status !== 0 && failingLines.length === 0;
    if (didNotRun && !hasNoTest)
        throw new Error(`The tests did not run, exit code ${run.status}:\n${output.slice(-2000)}`);
    return failingLines;
}

// A slow test must get the same time limit as in the full test run.
function listTimeLimitArguments(repoFolder: string): string[] {
    const packagePath = join(repoFolder, "package.json");
    if (!existsSync(packagePath))
        return [];
    const testScript: string = JSON.parse(readFileSync(packagePath, "utf8")).scripts?.test ?? "";
    const limitMatch = testScript.match(/--timeout[= ](\d+)/);
    return limitMatch === null ? [] : [`--timeout=${limitMatch[1]}`];
}

// The job text holds this output, because the helper runs no test.
export function readTestFileOutput(repoFolder: string, testPath: string, timeoutMs: number): string {
    if (!existsSync(testPath))
        return `${relative(repoFolder, testPath)}: the test file is gone`;
    return executeTestFileRun(repoFolder, testPath, timeoutMs).output;
}

function executeTestFileRun(repoFolder: string, testPath: string, timeoutMs: number): TestFileRun {
    const options = { cwd: repoFolder, encoding: "utf8" as const, maxBuffer: 256 * 1024 * 1024, timeout: timeoutMs };
    const run = isPythonFile(testPath)
        ? spawnSync("sh", ["-c", listTestCommands(repoFolder, [testPath])[0]], options)
        : spawnSync("bun", ["test", ...listTimeLimitArguments(repoFolder), testPath], options);
    const output = `${run.stdout}${run.stderr}`;
    const didTimeOut = (run.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT";
    if (didTimeOut)
        return { output: `${output}\nThe test run did not end in ${timeoutMs / 1000} seconds.`, status: run.status, didTimeOut };
    if (run.error)
        throw run.error;
    return { output, status: run.status, didTimeOut };
}

function listTestFailures(repoFolder: string, testFiles: string[]): string[] {
    const failures: string[] = [];
    if (testFiles.length === 0)
        return failures;
    for (const command of listTestCommands(repoFolder, testFiles))
        failures.push(...executeTestCommand(repoFolder, command));
    return failures;
}

function findErrorLine(output: string): string {
    for (const line of output.split("\n")) {
        if (line.startsWith("error: "))
            return line;
    }
    return "";
}

// A failingTest job has its test file run here, one time: the names and the output come from it.
function executeJobTestRun(repoFolder: string, job: Job): TestFileRun | undefined {
    const hasTestRun = job.workType === WorkType.FailingTest && existsSync(job.filePath);
    if (!hasTestRun)
        return undefined;
    return executeTestFileRun(repoFolder, job.filePath, 100000);
}

// Only a failingTest job runs a TypeScript test: the full suite of the round finds other breaks.
function listJobTestFailures(repoFolder: string, job: Job, jobRun: TestFileRun | undefined): string[] {
    if (job.workType !== WorkType.FailingTest)
        return [];
    const testName = relative(repoFolder, job.filePath);
    if (jobRun === undefined)
        return [`${testName}: the test file is gone`];
    if (isPythonFile(job.filePath) && !jobRun.didTimeOut)
        return listPythonRunFailures(repoFolder, jobRun);
    const failingLines = listFailingTestLines(jobRun.output);
    const didNotRun = jobRun.status !== 0 && failingLines.length === 0;
    if (!didNotRun)
        return failingLines;
    return [`${testName}: the test file did not run. ${findErrorLine(jobRun.output)}`];
}

function listJobFailures(repoFolder: string, job: Job, jobRun: TestFileRun | undefined): string[] {
    const walkName = job.walkName;
    const heldByOthers = listPathsOfOtherJobs(repoFolder, walkName);
    const files = listJobFiles(job, heldByOthers);
    // const debt = listDebtFailures(repoFolder, files, job.workType);
    const debt = listDebtFailures(repoFolder, files, job);
    // A file that does not parse stops the test runner before it names a test.
    if (debt.hasParseError)
        return debt.lines;
    // A name job runs the tests of changed files only: its names change later.
    const testSources = isNameJob(job.workType) ? listChangedPaths(files, job.sentAtSeconds) : files;
    // The job file of a failingTest job has its own run.
    const testFiles = listTestFiles(repoFolder, testSources, heldByOthers);
    removeRunTestFile(testFiles, job, jobRun);
    const pythonFailures = listTestFailures(repoFolder, testFiles);
    return [...debt.lines, ...listLeftoverFailures(repoFolder, job), ...pythonFailures, ...listJobTestFailures(repoFolder, job, jobRun)];
}

// A line can move, so the check looks for its text.
function listLeftoverFailures(repoFolder: string, job: Job): string[] {
    const isLeftoverJob = job.workType === WorkType.RenameLeftover && existsSync(job.filePath);
    if (!isLeftoverJob)
        return [];
    const fileLines = new Set<string>();
    for (const fileLine of readFileSync(job.filePath, "utf8").split("\n"))
        fileLines.add(fileLine.trim());
    const failures: string[] = [];
    for (const line of job.lines) {
        const [, oldName, lineText] = line.match(/: The old name `([^`]+)` is now `[^`]+`\. Line \d+: (.*)$/)!;
        if (fileLines.has(lineText))
            failures.push(`${relative(repoFolder, job.filePath)}: the old name \`${oldName}\` is still in this line: ${lineText}`);
    }
    return failures;
}

function removeRunTestFile(testFiles: string[], job: Job, jobRun: TestFileRun | undefined): void {
    if (jobRun === undefined)
        return;
    const runPlace = testFiles.indexOf(realpathSync.native(job.filePath));
    if (runPlace !== -1)
        testFiles.splice(runPlace, 1);
}

// The repair round gets the output too, so the helper runs no test there.
function listOutputLines(repoFolder: string, job: Job, jobRun: TestFileRun | undefined, failures: string[]): string[] {
    // A gone file has no run and no output: its failure line says all.
    if (jobRun === undefined)
        return [];
    const testName = relative(repoFolder, job.filePath);
    if (!containsFailureOfFile(failures, testName))
        return [];
    return ["Test output:", trimFailureOutput(jobRun.output)];
}

function containsFailureOfFile(failures: string[], fileName: string): boolean {
    for (const failure of failures) {
        const isOfFile = failure.startsWith(`${fileName}: `);
        if (isOfFile)
            return true;
    }
    return false;
}

function main(): void {
    const [repoFolder, walkName, jobFailureReason] = process.argv.slice(2);
    if (jobFailureReason === undefined)
        throw new Error("Usage: bun checkJob.ts <repoFolder> <walkName> <jobFailureReason>");
    // The helper gave up: there is nothing to check.
    if (jobFailureReason !== "none")
        return;
    const realRepoFolder = realpathSync.native(repoFolder);
    const job = findOpenJob(realRepoFolder, walkName);
    const jobRun = executeJobTestRun(realRepoFolder, job);
    const failures = listJobFailures(realRepoFolder, job, jobRun);
    for (const line of [...formatFailureLines(failures), ...listOutputLines(realRepoFolder, job, jobRun, failures)])
        console.log(line);
}

if (import.meta.main)
    main();
