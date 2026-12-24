// test-helpers
// Walks debtRatchet/mainLoop.mmd with fake helper chats on a private tmux server.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
// import { buildSingleChatPaneCommand } from "../claude-tmux/individualSession/singleChat.ts";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { addOverseerPane, createPoolBed, type PoolBed } from "./pool/helperPoolTestHelpers.ts";
import { readJobs, type Job } from "./pool/workFiles.ts";
import { createGitFolder } from "./walkDiagramTestHelpers.ts";

// What a fake helper does for one job. The key of a fix is "<workType> <file name>".
export interface FakeFix {
    text?: string;
    // functionPicks?: { oldName: string; newName: string }[];
    functionPicks?: { oldName: string; newName: string; line: number }[];
    filePicks?: { newStem: string }[];
    changesNoFile?: boolean;
}

export interface WalkBed {
    bed: PoolBed;
    repo: string;
}

export interface WalkOutcome {
    endBlock: string;
    jobs: string[];
    output: string;
}

// The fake helper is in two parts, to keep each function short.
// Turn end: context-exit of a real chat writes @context_percent; 15 closes the chat after one job.
function getFakeHelperStartCode(): string {
    return `
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const [receivedFile, jobProgram, repo] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
fs.writeFileSync(receivedFile, received);
function runJobTurn(walkName) {
  spawnSync("bun", [jobProgram, repo, walkName, receivedFile + ".error"]);
  spawnSync("tmux", ["set-option", "-p", "-t", process.env.TMUX_PANE, "@context_percent", "15"]);
}
`;
}

function getFakeHelperDataCode(): string {
    return `process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  if (text === "\\r") {
    if (received.includes("/exit\\x1b[201~")) process.exit(0);
    process.stdout.write("\\r\\x1b[2K❯ ");
    const walk = received.match(/walkName=([A-Za-z0-9-]+)/);
    received = "";
    if (walk) runJobTurn(walk[1]);
  } else if (received.endsWith("\\x1b[201~"))
    process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +3 lines]");
});
`;
}

function getFakeHelperCode(): string {
    const startCode = getFakeHelperStartCode();
    const dataCode = getFakeHelperDataCode();
    return startCode + dataCode;
}

// function addWorkingHelper(walkBed: WalkBed, helperNumber: number): void {
//     const { bed, repo } = walkBed;
//     const programPath = join(bed.folder, "workingHelper.cjs");
//     writeFileSync(programPath, getFakeHelperCode());
//     const receivedPath = join(bed.folder, `received-${helperNumber}.txt`);
//     const paneNameWord = buildSingleChatPaneCommand(`pool helper ${helperNumber}`, "sonnet", "");
//     const command = ["node", programPath, receivedPath, import.meta.filename, repo, paneNameWord];
//     const tmuxArguments = bed.hasServer ? ["new-window", "-d", "-t", "=pool:", ...command] : ["new-session", "-d", "-x", "200", "-y", "50", "-s", "pool", ...command];
//     const run = spawnSync("tmux", tmuxArguments, { encoding: "utf8", env: bed.environment });
//     assert.equal(run.status, 0, run.stderr);
//     bed.hasServer = true;
//     spawnSync("sleep", ["1"]);
// }

// the pool opens a new chat for each job: that chat runs this fake in place of claude
// function useWorkingHelperAsClaude(walkBed: WalkBed): void {
function installWorkingHelperAsClaude(walkBed: WalkBed): void {
    const { bed, repo } = walkBed;
    const programPath = join(bed.folder, "workingHelper.cjs");
    writeFileSync(programPath, getFakeHelperCode());
    writeFileSync(join(bed.folder, ".zshrc"), `claude() { node ${programPath} ${bed.folder}/received-$CLAUDE_TMUX_CHAT_NUMBER.txt ${import.meta.filename} ${repo} "$@" }\n`);
}

function buildTestText(testName: string): string {
    return `import { test } from "node:test";\n\ntest("${testName}", () => {});\n`;
}

// One source file with its test file, in a repo whose suite passes.
export function buildRepoTexts(sourceName: string, sourceText: string): Record<string, string> {
    return {
        [`${sourceName}.ts`]: sourceText,
        [`${sourceName}.test.ts`]: buildTestText(`test_${sourceName}`),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

export function getCleanText(): string {
    return "export function getValue(): number {\n    return 1;\n}\n";
}

export function getBadShapeText(): string {
    // Two assigns, so the only debt is the variable with no first value.
    return "export function getValue(): number {\n    let value: number;\n    value = 1;\n    value = value + 1;\n    return value;\n}\n";
}

// The repo has two helper places. fixes says what a helper does with each job.
export function createWalkBed(t: TestContext, fileTexts: Record<string, string>, fixes: Record<string, FakeFix>): WalkBed {
    const bed = createPoolBed(t);
    const repo = createRepoWithFiles({ ".gitignore": ".claude_hooks/\n", ...fileTexts });
    const walkBed = { bed, repo };
    writeFileSync(join(bed.folder, "fixes.json"), JSON.stringify(fixes));
    // useWorkingHelperAsClaude(walkBed);
    installWorkingHelperAsClaude(walkBed);
    addOverseerPane(bed);
    return walkBed;
}

function buildSuiteScriptText(counterPath: string, failingExpression: string): string {
    return `
const fs = require("node:fs");
const counterPath = ${JSON.stringify(counterPath)};
const runNumber = fs.existsSync(counterPath) ? Number(fs.readFileSync(counterPath, "utf8")) + 1 : 1;
fs.writeFileSync(counterPath, String(runNumber));
const failing = ${failingExpression};
if (failing !== "") {
  console.log("alpha.test.ts:");
  console.log("(fail) " + failing);
  process.exit(1);
}
`;
}

// Replaces the suite of the repo. failingExpression gives the name of the failing test of run number runNumber, or "" for a pass.
export function writeSuiteScript(walkBed: WalkBed, failingExpression: string): void {
    const counterPath = join(walkBed.bed.folder, "suite-runs.txt");
    const scriptPath = join(walkBed.bed.folder, "suite.cjs");
    // writeFileSync(scriptPath, `...the text that buildSuiteScriptText now returns...`);
    writeFileSync(scriptPath, buildSuiteScriptText(counterPath, failingExpression));
    writeFileSync(join(walkBed.repo, "package.json"), JSON.stringify({ scripts: { test: `node ${scriptPath}` } }));
}

function readJobLog(walkBed: WalkBed): string[] {
    const logPath = join(walkBed.repo, ".claude_hooks", "jobs.log");
    if (!existsSync(logPath))
        return [];
    // return readFileSync(logPath, "utf8").trim().split("\n");
    const logText = readFileSync(logPath, "utf8");
    const trimmedText = logText.trim();
    return trimmedText.split("\n");
}

// The walk closes the helper panes, so the tmux server can be gone at the end.
function markServerState(bed: PoolBed): void {
    const run = spawnSync("tmux", ["list-sessions"], { env: bed.environment });
    bed.hasServer = run.status === 0;
}

export function executeMainLoopWalk(walkBed: WalkBed): WalkOutcome {
    const { bed, repo } = walkBed;
    const walkFolder = createGitFolder();
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchet", "mainLoop.mmd");
    const walkerArguments = [join(import.meta.dirname, "walkDiagram.ts"), "start", diagramPath, "flow", `repoFolder=${repo}`, "helperCount=2", "sessionName=pool"];
    const environment = { ...bed.environment, CLAUDE_CODE_SESSION_ID: "parallel-flow-test" };
    const run = spawnSync("bun", walkerArguments, { cwd: walkFolder, encoding: "utf8", env: environment, timeout: 540000 });
    markServerState(bed);
    const runPath = join(walkFolder, ".claude_hooks", "diagramWalker", "flow-run.json");
    const output = `${run.stdout}${run.stderr}`;
    assert.ok(existsSync(runPath), `No run file ${runPath}. Exit ${run.status} ${run.signal}. The walker said:\n${output}`);
    const [rootState] = JSON.parse(readFileSync(runPath, "utf8"));
    return { endBlock: rootState.currentBlock, jobs: readJobLog(walkBed), output };
}

function writeFixedText(job: Job, fix: FakeFix): void {
    if (fix.text !== undefined)
        writeFileSync(job.filePath, fix.text);
}

// A real helper changes a code file when it repairs a test. No file change means no new test run.
// function changeFileOfTestRepair(job: Job, fix: FakeFix): void {
function modifyFileOfTestRepair(job: Job, fix: FakeFix): void {
    if (job.workType !== "failingTest")
        return;
    if (!fix.changesNoFile)
        appendFileSync(job.filePath, "\n");
}

function formatPicks(job: Job, picks: object[] | undefined): string {
    const jobPicks: object[] = [];
    for (const pick of picks ?? [])
        jobPicks.push({ path: job.filePath, ...pick });
    return JSON.stringify(jobPicks);
}

function findJob(repo: string, walkName: string): Job {
    for (const job of readJobs(repo)) {
        if (job.walkName === walkName)
            return job;
    }
    throw new Error(`No job for the walk ${walkName}`);
}

// The work of one fake helper on one job: log it, fix the file, release the job.
function executeFakeJob(repo: string, walkName: string, errorPath: string): void {
    const job = findJob(repo, walkName);
    const fileName = basename(job.filePath);
    appendFileSync(join(repo, ".claude_hooks", "jobs.log"), `${job.workType} ${fileName}\n`);
    const fixesPath = join(errorPath, "..", "fixes.json");
    const fixes: Record<string, FakeFix> = JSON.parse(readFileSync(fixesPath, "utf8"));
    const fix = fixes[`${job.workType} ${fileName}`] ?? {};
    writeFixedText(job, fix);
    // changeFileOfTestRepair(job, fix);
    modifyFileOfTestRepair(job, fix);
    const releaseArguments = [repo, walkName, formatPicks(job, fix.functionPicks), formatPicks(job, fix.filePicks), "none"];
    const run = spawnSync("bun", [join(import.meta.dirname, "pool", "releaseWork.ts"), ...releaseArguments], { encoding: "utf8" });
    if (run.status !== 0)
        appendFileSync(errorPath, run.stderr);
}

function main(): void {
    const [repo, walkName, errorPath] = process.argv.slice(2);
    executeFakeJob(repo, walkName, errorPath);
}

if (import.meta.main)
    main();
