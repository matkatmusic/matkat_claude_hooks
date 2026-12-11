// Loads the files of each mod with the mod loader. tsc passes an import that this loader refuses.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { executeGit } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { listSourceFailures, parseLoadFailures, removePassedOnFailures, type LoadFailure } from "./parseModTestOutput.ts";

// The runner loads a mod only when hooks/hooks.json names its modules.
function isModFolder(folder: string): boolean {
    const hooksPath = join(folder, "hooks/hooks.json");
    const hasHooksFile = existsSync(hooksPath);
    if (!hasHooksFile)
        return false;
    return JSON.parse(readFileSync(hooksPath, "utf8")).modules !== undefined;
}

function listModFolders(repoRoot: string): string[] {
    const modFolders: string[] = [];
    for (const path of executeGit(["ls-files", "--recurse-submodules"], repoRoot).split("\n")) {
        const pluginFilePattern = /(^|\/)\.claude-plugin\/plugin\.json$/;
        const isPluginFile = pluginFilePattern.test(path);
        if (!isPluginFile)
            continue;
        const folder = resolve(repoRoot, path, "../..");
        const isMod = isModFolder(folder);
        if (isMod)
            modFolders.push(folder);
    }
    return modFolders;
}

// The runner loads the test files itself. Spec files belong to bun.
function isProbedFile(file: string): boolean {
    const isScript = file.endsWith(".ts");
    if (!isScript)
        return false;
    const otherFilePattern = /(\.test|\.spec|\.d)\.ts$/;
    const isOtherFile = otherFilePattern.test(file);
    if (isOtherFile)
        return false;
    const outsidePattern = /(^|\/)(node_modules|\.claude-plugin)\//;
    return !outsidePattern.test(file);
}

// One test file for each other file, so a file that no test imports is loaded too.
function writeProbes(copyFolder: string): Map<string, string> {
    const probedFiles = new Map<string, string>();
    for (const file of readdirSync(copyFolder, { recursive: true }) as string[]) {
        const isProbed = isProbedFile(file);
        if (!isProbed)
            continue;
        const probeName = `loadProbe${probedFiles.size}.test.ts`;
        writeFileSync(join(copyFolder, probeName), `import { test } from 'claude-code/testing';\nimport './${file}';\ntest('loads', () => {});\n`);
        probedFiles.set(probeName, file);
    }
    return probedFiles;
}

async function executeModTests(folder: string): Promise<string> {
    const child = Bun.spawn(["claude", "plugin", "test", "."], { cwd: folder, stdout: "pipe", stderr: "pipe", timeout: 120000 });
    const readings = [new Response(child.stdout).text(), new Response(child.stderr).text()];
    const text = (await Promise.all(readings)).join("\n");
    await child.exited;
    // exit code 1 also means a failed test, so only the summary line shows that the runner ran
    const resultPattern = /^Ran \d+ tests? across|no hooks module to load/m;
    const hasResult = resultPattern.test(text);
    if (!hasResult)
        throw new Error(`claude plugin test gave no result in ${folder}:\n${text}`);
    return text;
}

// Probes go into a copy: a new mod file reloads open chats.
async function listFolderLoadFailures(modFolder: string): Promise<LoadFailure[]> {
    const copyFolder = realpathSync(mkdtempSync(`${tmpdir()}/mod-load-`));
    cpSync(modFolder, copyFolder, { recursive: true });
    const probedFiles = writeProbes(copyFolder);
    const output = await executeModTests(copyFolder);
    rmSync(copyFolder, { recursive: true, force: true });
    const failures: LoadFailure[] = [];
    for (const { filePath, errorText } of removePassedOnFailures(listSourceFailures(parseLoadFailures(output), probedFiles), modFolder))
        failures.push({ filePath: join(modFolder, filePath), errorText: errorText.replaceAll(copyFolder, modFolder) });
    return failures;
}

export async function listModLoadFailures(repoRoot: string): Promise<LoadFailure[]> {
    const runningChecks: Promise<LoadFailure[]>[] = [];
    for (const modFolder of listModFolders(repoRoot))
        runningChecks.push(listFolderLoadFailures(modFolder));
    return (await Promise.all(runningChecks)).flat();
}

function getModLoadBaselinePath(repoRoot: string): string {
    return `${dirname(getFixWorkflowCopyPath(repoRoot))}/modLoadBaseline.json`;
}

export async function writeModLoadBaseline(repoRoot: string): Promise<void> {
    const baselineKeys: string[] = [];
    for (const { filePath, errorText } of await listModLoadFailures(repoRoot))
        baselineKeys.push(`${filePath}: ${errorText}`);
    const baselinePath = getModLoadBaselinePath(repoRoot);
    mkdirSync(dirname(baselinePath), { recursive: true });
    writeFileSync(baselinePath, JSON.stringify(baselineKeys));
}

// The one call for checkLap.ts: a load failure from before the run is not the work of the loop.
export async function listNewModLoadFailures(repoRoot: string): Promise<LoadFailure[]> {
    const knownKeys = new Set<string>(JSON.parse(readFileSync(getModLoadBaselinePath(repoRoot), "utf8")));
    const newFailures: LoadFailure[] = [];
    for (const failure of await listModLoadFailures(repoRoot)) {
        const isKnown = knownKeys.has(`${failure.filePath}: ${failure.errorText}`);
        if (!isKnown)
            newFailures.push(failure);
    }
    return newFailures;
}
