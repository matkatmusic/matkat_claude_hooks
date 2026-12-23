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
import { readJobs, writeJobs, type Job } from "./workFiles.ts";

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

export function createPoolBed(t: TestContext): PoolBed {
    // A socket path has a length limit, so the folder is under /tmp.
    const folder = realpathSync(mkdtempSync("/tmp/hp-"));
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_TMPDIR: folder, BUN_JSC_useTailCalls: "0", CLAUDE_HOOKS_SESSION_STATE_DIR: folder };
    // With TMUX set, tmux ignores TMUX_TMPDIR and uses the live server.
    delete environment.TMUX;
    delete environment.TMUX_PANE;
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
  if (text === "\\r")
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
}

export function addBusyHelper(bed: PoolBed, helperNumber: number): void {
    const busyScreen = "❯ \\n\\033[2mesc to interrupt\\033[0m\\n";
    addPane(bed, buildFakeChatCommand(`${getPoolSessionName()} helper ${helperNumber}`, "", busyScreen));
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

// Returns the output of each of the two starts.
export function launchTwoJobs(bed: PoolBed): string[] {
    addHelper(bed, 1);
    addHelper(bed, 2);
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
