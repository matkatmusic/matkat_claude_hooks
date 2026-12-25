// test-helpers Runs helperPool.ts against fake helper chats on a private tmux server.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSingleChatPaneCommand, buildSwapRecordPath, writeSwapRecord } from "../../claude-tmux/individualSession/singleChat.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { buildFakeChatCommand } from "./helperPanesTestHelpers.ts";
import { addDebtLine, createQueuedRepo, type QueuedRepo } from "./takeWorkTestHelpers.ts";
import { getPoolFolder, readJobs, writeJobs, type Job } from "./workFiles.ts";

function getPoolSessionName(): string {
    return "pool";
}

export interface PoolBed {
    queuedRepo: QueuedRepo;
    folder: string;
    environment: NodeJS.ProcessEnv;
    hasServer: boolean;
}

function executeTmux(bed: PoolBed, tmuxArguments: string[]): string {
    const result = spawnSync("tmux", tmuxArguments, { encoding: "utf8", env: bed.environment });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
}

function createServerCloser(bed: PoolBed): () => void {
    return function closePrivateServer(): void {
        if (!bed.hasServer)
            return;
        const socketPath = executeTmux(bed, ["display-message", "-p", "#{socket_path}"]);
        const isPrivateSocket = socketPath.startsWith(`${bed.folder}/`);
        assert.ok(isPrivateSocket, socketPath);
        spawnSync("tmux", ["-S", socketPath, "kill-server"]);
    };
}

function writeFakeHelperFiles(folder: string): void {
    writeFileSync(join(folder, "fakeHelper.cjs"), getFakeHelperSetupCode() + getFakeHelperDataCode());
    writeFileSync(join(folder, ".zshrc"), `claude() { node ${folder}/fakeHelper.cjs ${folder}/received-$CLAUDE_TMUX_CHAT_NUMBER.txt "$@" }\n`);
}

export function createPoolBed(t: TestContext): PoolBed {
    // A socket path has a length limit, so the folder is under /tmp.
    const folder = realpathSync(mkdtempSync("/tmp/hp-"));
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_TMPDIR: folder, BUN_JSC_useTailCalls: "0", CLAUDE_HOOKS_SESSION_STATE_DIR: folder };
    // With TMUX set, tmux ignores TMUX_TMPDIR and uses the live server.
    delete environment.TMUX;
    delete environment.TMUX_PANE;
    for (const variableName of Object.keys(environment)) {
        if (variableName.startsWith("CLAUDE_TMUX_"))
            delete environment[variableName];
    }
    // a chat that the pool starts runs this fake in place of claude
    environment.ZDOTDIR = folder;
    writeFakeHelperFiles(folder);
    const bed = { queuedRepo: createQueuedRepo(), folder, environment, hasServer: false };
    t.after(createServerCloser(bed));
    return bed;
}

function addPane(bed: PoolBed, command: string[]): void {
    if (bed.hasServer)
        executeTmux(bed, ["new-window", "-d", "-t", `=${getPoolSessionName()}:`, ...command]);
    else
        executeTmux(bed, ["new-session", "-d", "-x", "200", "-y", "50", "-s", getPoolSessionName(), ...command]);
    bed.hasServer = true;
    spawnSync("sleep", ["0.5"]);
}

function getFakeHelperSetupCode(): string {
    return `
const fs = require("node:fs");
const [receivedFile] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
fs.writeFileSync(receivedFile, received);
`;
}

// Draws the paste marker, clears the box on Enter and records each byte.
function getFakeHelperDataCode(): string {
    return `process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  const ignoresExit = fs.existsSync(require("node:path").join(require("node:path").dirname(receivedFile), "ignore-exit"));
  if (text === "\\r" && received.includes("/exit\\x1b[201~") && !ignoresExit)
    process.exit(0);
  else if (text === "\\r")
    process.stdout.write("\\r\\x1b[2K❯ ");
  else if (received.endsWith("\\x1b[201~"))
    process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +3 lines]");
});
`;
}

function getReceivedPath(bed: PoolBed, helperNumber: number): string {
    return join(bed.folder, `received-${helperNumber}.txt`);
}

// The fake writes this file after it draws its prompt.
function waitForFakeHelper(receivedPath: string): void {
    for (let waited = 0; waited < 50; waited++) {
        const isStarted = existsSync(receivedPath);
        if (isStarted)
            break;
        spawnSync("sleep", ["0.1"]);
    }
    assert.equal(existsSync(receivedPath), true);
    spawnSync("sleep", ["0.5"]);
}

export function addHelper(bed: PoolBed, helperNumber: number): void {
    const programPath = join(bed.folder, "fakeHelper.cjs");
    writeFileSync(programPath, getFakeHelperSetupCode() + getFakeHelperDataCode());
    const paneNameWord = buildSingleChatPaneCommand(`${getPoolSessionName()} helper ${helperNumber}`, "sonnet", "");
    addPane(bed, ["node", programPath, getReceivedPath(bed, helperNumber), paneNameWord]);
    waitForFakeHelper(getReceivedPath(bed, helperNumber));
    writeHelperLimit(bed, helperNumber);
}

// the limit that "assert" saves: here each added helper takes one place
function writeHelperLimit(bed: PoolBed, helperLimit: number): void {
    mkdirSync(getPoolFolder(bed.queuedRepo.repo), { recursive: true });
    writeFileSync(join(getPoolFolder(bed.queuedRepo.repo), "helper-limit"), String(helperLimit));
}

// the pool opens new windows beside the pane in TMUX_PANE
export function addOverseerPane(bed: PoolBed): void {
    // a full walk takes longer than 60 s
    // addPane(bed, ["sleep", "60"]);
    addPane(bed, ["sleep", "600"]);
    bed.environment.TMUX_PANE = executeTmux(bed, ["list-panes", "-t", `=${getPoolSessionName()}:`, "-F", "#{pane_id}"]);
}

function findHelperPaneOf(bed: PoolBed, helperNumber: number): string {
    const listing = executeTmux(bed, ["list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}"]);
    const namePattern = new RegExp(`${getPoolSessionName()} helper ${helperNumber}(?!\\d)`);
    for (const line of listing.split("\n")) {
        const isPaneOfHelper = namePattern.test(line);
        if (isPaneOfHelper)
            return line.split(" ")[0];
    }
    throw new Error(`No pane of helper ${helperNumber} in: ${listing}`);
}

// the value that the context-exit mod of a chat writes at the end of a turn
export function setContextPercent(bed: PoolBed, helperNumber: number, percent: number): void {
    executeTmux(bed, ["set-option", "-p", "-t", findHelperPaneOf(bed, helperNumber), "@context_percent", String(percent)]);
}

export function setPaneOption(bed: PoolBed, helperNumber: number, option: string, value: string): void {
    executeTmux(bed, ["set-option", "-p", "-t", findHelperPaneOf(bed, helperNumber), option, value]);
}

export function readPaneOption(bed: PoolBed, helperNumber: number, option: string): string {
    return executeTmux(bed, ["display-message", "-p", "-t", findHelperPaneOf(bed, helperNumber), `#{${option}}`]);
}

// a chat that the pool opens then gets a number above the fake helpers
export function setHighestHelperNumber(bed: PoolBed, highestNumber: number): void {
    const trackerPath = join(bed.folder, "tracker.json");
    writeFileSync(trackerPath, JSON.stringify({ [`${getPoolSessionName()} helper`]: highestNumber }));
    executeTmux(bed, ["set-option", "-t", getPoolSessionName(), "@claude_tmux_tracker", trackerPath]);
}

export function addBusyHelper(bed: PoolBed, helperNumber: number): void {
    const busyScreen = "❯ \\n\\033[2mesc to interrupt\\033[0m\\n";
    addPane(bed, buildFakeChatCommand(`${getPoolSessionName()} helper ${helperNumber}`, "", busyScreen));
    writeHelperLimit(bed, helperNumber);
}

export function addTypingHelper(bed: PoolBed, helperNumber: number): void {
    const typingScreen = "❯ half typed text\\n";
    addPane(bed, buildFakeChatCommand(`${getPoolSessionName()} helper ${helperNumber}`, "", typingScreen));
    writeHelperLimit(bed, helperNumber);
}

export function readReceived(bed: PoolBed, helperNumber: number): string {
    return readFileSync(getReceivedPath(bed, helperNumber), "utf8");
}

// addQueuedWork queues longFunction lines, so these subcommands ask for that type.
function listTypeArguments(subcommand: string): string[] {
    const isTypedSubcommand = ["work", "start", "wait"].includes(subcommand);
    if (isTypedSubcommand)
        return [WorkType.LongFunction];
    return [];
}

export function executePool(bed: PoolBed, subcommand: string, ...extraArguments: string[]) {
    const programArguments = [join(import.meta.dirname, "helperPool.ts"), subcommand, bed.queuedRepo.repo, getPoolSessionName(), ...extraArguments, ...listTypeArguments(subcommand)];
    return spawnSync(process.execPath, programArguments, { encoding: "utf8", env: bed.environment, timeout: 25000 });
}

function addOverseerPaneAboveHelpers(bed: PoolBed, highestNumber: number): void {
    addOverseerPane(bed);
    setHighestHelperNumber(bed, highestNumber);
}

// Returns the output of each of the two starts.
export function assertStartGivesOneJobToEachHelper(t: TestContext, helperCount: number): void {
    const bed = createPoolBed(t);
    const helperNumbers = [...Array(helperCount).keys()];
    addOverseerPaneAboveHelpers(bed, helperCount);
    for (const number of helperNumbers) {
        addHelper(bed, number + 1);
        addQueuedWork(bed, `${bed.queuedRepo.repo}/file${number}.ts`);
    }
    // Step 1: one start for each helper, as the pool loop does in one pass.
    for (const number of helperNumbers)
        assert.equal(executePool(bed, "start", "helperWorkLoop.mmd").status, 0, `start ${number}`);
    // Step 2: each helper holds one open job.
    const chatNames = new Set<string>();
    for (const job of readJobs(bed.queuedRepo.repo))
        chatNames.add(job.chatName);
    assert.equal(chatNames.size, helperCount);
}

export function launchTwoJobs(bed: PoolBed): string[] {
    addOverseerPane(bed);
    addHelper(bed, 1);
    addHelper(bed, 2);
    setHighestHelperNumber(bed, 2);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    const outputs: string[] = [];
    for (let start = 0; start < 2; start++) {
        const result = executePool(bed, "start", "helperWorkLoop.mmd");
        assert.equal(result.status, 0, result.stderr);
        outputs.push(result.stdout);
    }
    return outputs;
}

export function assertStartCommandReceived(bed: PoolBed, helperNumber: number, walkName: string): void {
    const received = readReceived(bed, helperNumber);
    assert.match(received, new RegExp(`bun --cwd=${bed.queuedRepo.repo} \\S+/diagramWalker/walkDiagram.ts start \\S+/diagrams/debtRatchet/helperWorkLoop.mmd ${walkName} `));
    assert.ok(received.includes(`walkName=${walkName}`));
}

export function addOpenJob(bed: PoolBed, walkName: string, helperNumber: number, sentAtSeconds: number = Math.floor(Date.now() / 1000), workType: WorkType = WorkType.LongFunction): void {
    const filePath = bed.queuedRepo.aPath;
    const job: Job = { walkName, chatName: `${getPoolSessionName()} helper ${helperNumber}`, workType, filePath, lines: [], heldPaths: [filePath], sentAtSeconds, isReleased: false };
    writeJobs(bed.queuedRepo.repo, [...readJobs(bed.queuedRepo.repo), job]);
}

export function addQueuedWork(bed: PoolBed, filePath: string): void {
    addDebtLine(bed.queuedRepo, WorkType.LongFunction, filePath);
}

// The shell runs beside the test, so the walk ends while executePool blocks.
export function writeEndedRunFileLater(bed: PoolBed, walkName: string, delaySeconds: number): void {
    writeEndedRunFile(bed, walkName);
    const runPath = join(bed.queuedRepo.repo, ".claude_hooks", "diagramWalker", `${walkName}-run.json`);
    renameSync(runPath, `${runPath}.later`);
    spawn("sh", ["-c", 'sleep "$1" && mv "$2.later" "$2"', "sh", String(delaySeconds), runPath]);
}

export function writeEndedRunFile(bed: PoolBed, walkName: string): void {
    const runFolder = join(bed.queuedRepo.repo, ".claude_hooks", "diagramWalker");
    mkdirSync(runFolder, { recursive: true });
    writeFileSync(join(runFolder, `${walkName}-run.json`), JSON.stringify([{ isEnded: true, currentBlock: "B_EXIT" }]));
}

export function writeHelperSwapRecord(bed: PoolBed): void {
    const recordPath = buildSwapRecordPath(bed.folder, "old");
    mkdirSync(join(bed.folder, "claude-tmux"), { recursive: true });
    assert.equal(existsSync(recordPath), false);
    writeSwapRecord(recordPath, { newChatName: `${getPoolSessionName()} helper 9`, newPane: "", isNewChatReady: false });
}
