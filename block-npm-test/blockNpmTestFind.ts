import { splitSimpleCommands } from "../shared/blockNpmTestSplit.ts";
import { buildTestRun, type TestRun } from "./blockNpmTestFindHelpers.ts";
import { isRunner } from "./blockNpmTestIsRunner.ts";
import { parseShellScripts } from "./blockNpmTestShellScripts.ts";

/* disabled: the hook no longer reads package.json script text
function readPackageScript(folder: string, scriptName: string): string {
    const packagePath = `${folder}/package.json`;
    const hasPackageFile = existsSync(packagePath);
    if (!hasPackageFile)
        return "";
    return JSON.parse(readFileSync(packagePath, "utf8")).scripts?.[scriptName] ?? "";
}

const FOLDER_FLAG_OF_MANAGER: Record<string, string> = { npm: "--prefix", yarn: "--cwd", bun: "--cwd" };

interface PackageScript {
    name: string;
    folder: string;
}

// The package.json script that a package manager command runs, and the folder of that package.json.
function findPackageScript(words: string[], chatFolder: string): PackageScript | undefined {
    const [program, ...restWords] = removeLeadingWords(words);
    const manager = basename(program ?? "");
    const isPackageManager = PACKAGE_MANAGERS.has(manager);
    if (!isPackageManager)
        return undefined;
    const isNpm = manager === "npm";
    const isBun = manager === "bun";
    const folderFlag = FOLDER_FLAG_OF_MANAGER[manager];
    let folder = chatFolder;
    let commandWord: string | undefined;
    let scriptName: string | undefined;
    let hasSeparateFlagValue = false;
    for (let i = 0; i < restWords.length; i++) {
        const word = restWords[i];
        const endsManagerFlags = word === "--";
        if (endsManagerFlags)
            break;
        const isFolderFlag = word === folderFlag;
        if (isFolderFlag)
            folder = resolve(chatFolder, restWords[i + 1] ?? "");
        const holdsFolder = word.startsWith(`${folderFlag}=`);
        if (holdsFolder)
            folder = resolve(chatFolder, word.slice(word.indexOf("=") + 1));
        const takesValue = PACKAGE_FLAGS_WITH_VALUE.has(word);
        if (takesValue) {
            hasSeparateFlagValue = true;
            i++;
            continue;
        }
        const isFlag = word.startsWith("-");
        if (isFlag)
            continue;
        const isFirstPlainWord = commandWord === undefined;
        if (isFirstPlainWord) {
            commandWord = word;
            const isRunWord = commandWord === "run" || commandWord === "run-script";
            if (isRunWord)
                continue;
            const isTestWord = commandWord === "test";
            if (isTestWord) {
                // "bun test" is bun's own test runner, but "bun --cwd folder test" runs the "test" script
                const runsBunTestRunner = isBun && !hasSeparateFlagValue;
                if (!runsBunTestRunner)
                    scriptName = "test";
            }
            const isNpmTestAlias = isNpm && commandWord === "t";
            if (isNpmTestAlias)
                scriptName = "test";
        }
        else {
            const followsRunWord = commandWord === "run" || commandWord === "run-script";
            if (followsRunWord)
                scriptName ??= word;
        }
        // only npm reads its own flags after the script name
        const hasScriptName = scriptName !== undefined;
        if (hasScriptName) {
            if (!isNpm)
                break;
        }
    }
    if (scriptName === undefined)
        return undefined;
    return { name: scriptName, folder };
}

// // "<manager> run <script>" is a test when the script text in package.json holds a test runner word.

// A package script run is a test when the script text in package.json holds a test runner word.
function isPackageScriptTestRun(words: string[], chatFolder: string): boolean {
    const script = findPackageScript(words, chatFolder);
    if (script === undefined)
        return false;
    const isBaselineScript = script.name === "test:baseline";
    if (isBaselineScript)
        return false;
    return containsTestRunnerWord(readPackageScript(script.folder, script.name));
}

// The script text that the typed command runs, or "" when it runs no script.
export function readTypedPackageScript(command: string, chatFolder: string): string {
    const typedWords = splitSimpleCommands(command)[0];
    const script = findPackageScript(typedWords, chatFolder);
    if (script === undefined)
        return "";
    return readPackageScript(script.folder, script.name);
}

export function containsPackageScriptTestRun(command: string, folder: string): boolean {
    const commands = parseShellScripts(splitSimpleCommands(command));
    for (const words of commands) {
        const isTestRun = isPackageScriptTestRun(words, folder);
        if (isTestRun)
            return true;
    }
    return false;
}

// */

// True when the typed words themselves start the test, not text inside bash -c or eval.
export function isTypedTestRun(command: string): boolean {
    const typedWords = splitSimpleCommands(command)[0];
    return isRunner(typedWords);
}

// Every test-runner command in the line, in order.
export function findTestRuns(command: string): TestRun[] {
    const commands = parseShellScripts(splitSimpleCommands(command));
    const runs: TestRun[] = [];
    for (let i = 0; i < commands.length; i++) {
        const isTestRunner = isRunner(commands[i]);
        if (isTestRunner)
            runs.push(buildTestRun(commands, i));
    }
    return runs;
}

// The first test-runner command in the line.
export function findTestRun(command: string): TestRun | undefined {
    return findTestRuns(command)[0];
}
