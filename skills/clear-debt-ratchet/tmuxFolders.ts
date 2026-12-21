// The private tmux server folders of the test step, and the list file that names them.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { getAnswersFolder } from "./fixWorkflowFolder.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

function getFolderStart(): string {
    return "/tmp/debt-tmux-";
}

// // In the answers folder: the start of a run removes it, so a run never closes a server of an earlier run.
// function getListPath(repoRoot: string): string {
//     return `${getAnswersFolder(repoRoot)}/tmuxFolders.txt`;
// }
// Above the answers folder: a new run keeps the file, so its first lap closes what a stopped run left.
function getListPath(repoRoot: string): string {
    return `${dirname(getAnswersFolder(repoRoot))}/tmuxFolders.txt`;
}

export function createTmuxFolder(repoRoot: string): string {
    // A tmux socket path has a length limit, so the folder is short.
    const folder = mkdtempSync(getFolderStart());
    mkdirSync(getAnswersFolder(repoRoot), { recursive: true });
    appendFileSync(getListPath(repoRoot), `${folder}\n`);
    return folder;
}

function containsProcess(processId: number): boolean {
    return spawnSync("ps", ["-p", String(processId)]).status === 0;
}

// kill-server returns when the server has told its client to exit, a few milliseconds before the server process ends.
function waitForProcessExit(processId: number): void {
    const deadline = Date.now() + 5000;
    while (containsProcess(processId)) {
        if (Date.now() > deadline)
            throw new Error(`The tmux server ${processId} did not exit.`);
        Bun.sleepSync(10);
    }
}

// -S names the socket: tmux cannot reach the user's server. A dead socket gives no server id and kill-server exits with an error.
function killTmuxServer(socketPath: string): void {
    const serverIdRun = spawnSync("tmux", ["-S", socketPath, "display-message", "-p", "#{pid}"], { encoding: "utf8" });
    spawnSync("tmux", ["-S", socketPath, "kill-server"]);
    const isServerAlive = serverIdRun.status === 0;
    if (isServerAlive)
        waitForProcessExit(Number(serverIdRun.stdout));
}

export function removeTmuxFolder(folder: string): void {
    const isTestStepFolder = folder.startsWith(getFolderStart());
    if (!isTestStepFolder)
        throw new Error(`The test step did not make this folder: ${folder}`);
    const socketFolder = `${folder}/tmux-${process.getuid!()}`;
    const socketNames = existsSync(socketFolder) ? readdirSync(socketFolder) : [];
    // // -S names the socket: tmux cannot reach the user's server. A dead socket exits with an error.
    // for (const name of socketNames)
    //     spawnSync("tmux", ["-S", `${socketFolder}/${name}`, "kill-server"]);
    for (const name of socketNames)
        killTmuxServer(`${socketFolder}/${name}`);
    rmSync(folder, { recursive: true, force: true });
}

export function removeEarlierTmuxFolders(repoRoot: string): void {
    const listPath = getListPath(repoRoot);
    const isListPresent = existsSync(listPath);
    if (!isListPresent)
        return;
    for (const folder of readFileSync(listPath, "utf8").split("\n")) {
        if (folder !== "")
            removeTmuxFolder(folder);
    }
    rmSync(listPath);
}

// The test agent gives one folder. The end step gives none, so every listed folder closes.
function main(): void {
    const folder = process.argv[2];
    if (folder !== undefined) {
        removeTmuxFolder(folder);
        return;
    }
    removeEarlierTmuxFolders(readDebtPaths(process.cwd()).repoRoot);
    // runProgramOnce.ts reads the answer of a program as JSON.
    console.log("{}");
}

if (import.meta.main)
    main();
