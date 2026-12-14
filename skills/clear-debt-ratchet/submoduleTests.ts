// The test commands of the changed submodules, for the test step of the loop.
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";
import { executeGit } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { LapActionName } from "./lapAction.ts";
import { createTmuxFolder, removeEarlierTmuxFolders } from "./tmuxFolders.ts";

export interface SubmoduleTests {
    testStepLines: string[];
    submodulesWithoutTestCommand: string[];
}

// Each submodule folder, an outer one before its inner ones.
export function listSubmodules(repoRoot: string): string[] {
    const folders: string[] = [];
    for (const folder of executeGit(["submodule", "foreach", "--quiet", "--recursive", "pwd"], repoRoot).split("\n")) {
        if (folder !== "")
            folders.push(folder);
    }
    return folders;
}

// function listChangedSubmodules(repoRoot: string): string[] {
export function listChangedSubmodules(repoRoot: string): string[] {
    const changed: string[] = [];
    // for (const folder of executeGit(["submodule", "foreach", "--quiet", "--recursive", "pwd"], repoRoot).split("\n")) {
    //     if (folder === "")
    //         continue;
    for (const folder of listSubmodules(repoRoot)) {
        // A change in a submodule inside this one does not count as a change of this one.
        const hasChanges = executeGit(["status", "--porcelain", "--ignore-submodules=all"], folder) !== "";
        if (hasChanges)
            changed.push(folder);
    }
    return changed;
}

function containsTestCommand(folder: string): boolean {
    const packagePath = `${folder}/package.json`;
    const isPackagePresent = existsSync(packagePath);
    if (!isPackagePresent)
        return false;
    // return JSON.parse(readFileSync(packagePath, "utf8")).scripts?.test !== undefined;
    const testScript: string = JSON.parse(readFileSync(packagePath, "utf8")).scripts?.test ?? "";
    // The npm default script only prints this text and fails.
    const isNpmDefault = testScript.includes("no test specified");
    if (isNpmDefault)
        return false;
    return testScript !== "";
}

// The Python lines of a lap change this sentence of the header.
export function getOnlyCommandsSentence(): string {
    return "Run no other test command in these folders.";
}

// A private tmux server: no session of the user is touched, and the last line ends each test session.
function formatTestStepLines(folders: string[], tmuxFolder: string): string[] {
    // Without the folder, tmux uses the user's server: env -C stops. The hook refuses "&&".
    const tmux = `env -u TMUX -u TMUX_PANE -C ${tmuxFolder} TMUX_TMPDIR=${tmuxFolder}`;
    // const header = "These submodules changed. Run each command below one time, in this order, also after a failed run. Run no other test command in these folders. Wait until each run is finished before you start the next command. For a failed test of these commands, join a relative file path with the --cwd folder of its command.";
    const header = `These submodules changed. Run each command below one time, in this order, also after a failed run. ${getOnlyCommandsSentence()} Wait until each run is finished before you start the next command. For a failed test of these commands, join a relative file path with the --cwd folder of its command.`;
    const lines = [header, `${tmux} tmux new-session -d -s debt-ratchet-tests`];
    for (const folder of folders)
        lines.push(`${tmux} bun --cwd="${folder}" run test`);
    // lines.push(`${tmux} tmux kill-server`);
    lines.push(`bun "${import.meta.dirname}/tmuxFolders.ts" ${tmuxFolder}`);
    return lines;
}

export function listSubmoduleTests(repoRoot: string): SubmoduleTests {
    const folders: string[] = [];
    const submodulesWithoutTestCommand: string[] = [];
    for (const folder of listChangedSubmodules(repoRoot)) {
        const hasTestCommand = containsTestCommand(folder);
        if (hasTestCommand)
            folders.push(folder);
        else
            submodulesWithoutTestCommand.push(relative(repoRoot, folder));
    }
    const testStepLines = folders.length > 0 ? formatTestStepLines(folders, createTmuxFolder(repoRoot)) : [];
    return { testStepLines, submodulesWithoutTestCommand };
}

export function removeTestedNames(names: string[], testedNames: string[]): string[] {
    const untestedNames: string[] = [];
    for (const name of names) {
        const isTested = testedNames.includes(name);
        if (!isTested)
            untestedNames.push(name);
    }
    return untestedNames;
}

// Only a done or stop lap goes to the test step.
export function listLapTestFields(action: unknown, repoRoot: string): Partial<SubmoduleTests> {
    // An agent can stop before its last line: each lap closes what the earlier laps of this run left.
    removeEarlierTmuxFolders(repoRoot);
    const isEndAction = action === LapActionName.Done || action === LapActionName.Stop;
    return isEndAction ? listSubmoduleTests(repoRoot) : {};
}
