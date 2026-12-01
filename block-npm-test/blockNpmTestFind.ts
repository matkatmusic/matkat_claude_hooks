// import { existsSync, readFileSync } from "node:fs";
// import { basename, resolve } from "node:path";
import { basename } from "node:path";
import { splitSimpleCommands } from "./blockNpmTestSplit.ts";
import { buildTestRun, type TestRun } from "./blockNpmTestFindHelpers.ts";

// const RUNNERS = new Set(["jest", "vitest", "mocha"]);
// export const TEST_RUNNER_WORDS = [
//     "jest", "vitest", "mocha", "pytest", "--test", "make test",
//     "npm test", "npm t", "npm run test", "yarn test", "yarn run test",
//     "pnpm test", "pnpm run test", "bun test", "bun run test",
// ];
// const NODE_FLAGS_WITH_VALUE = new Set(["--import", "--require", "-r", "--loader", "--experimental-loader"]);
// const PACKAGE_MANAGERS = new Set(["npm", "yarn", "pnpm", "bun"]);
// const PACKAGE_FLAGS_WITH_VALUE = new Set(["--cwd", "--prefix", "--dir", "-C", "--filter"]);
// const PACKAGE_LAUNCH_WORDS = new Set(["exec", "x", "dlx"]);
// const LEADING_WORDS = new Set(["!", "{", "if", "elif", "while", "until", "then", "do", "else", "time", "env", "exec", "nohup", "command", "rtk"]);

function countSkippedWords(word: string): number {
    const leadingWords = new Set(["!", "{", "if", "elif", "while", "until", "then", "do", "else", "time", "env", "exec", "nohup", "command", "rtk"]);
    const isAssignment = /^\w+=/.test(word);
    const isLeadingWord = leadingWords.has(word);
    const isSkippedWord = isAssignment || isLeadingWord;
    if (isSkippedWord)
        return 1;
    const isTimeout = word === "timeout";
    if (isTimeout)
        // the word after timeout is the time limit
        return 2;
    return 0;
}

// Skips VAR=value words, shell keywords and wrapper commands that stand before the real command.
function removeLeadingWords(words: string[]): string[] {
    let start = 0;
    while (start < words.length) {
        // const isAssignment = /^\w+=/.test(words[start]);
        // const isLeadingWord = LEADING_WORDS.has(words[start]);
        // const isSkippedWord = isAssignment || isLeadingWord;
        // if (isSkippedWord) {
        //     start += 1;
        //     continue;
        // }
        // const isTimeout = words[start] === "timeout";
        // if (isTimeout) {
        //     start += 2;
        //     continue;
        // }
        const skippedCount = countSkippedWords(words[start]);
        const isCommandWord = skippedCount === 0;
        if (isCommandWord)
            break;
        start += skippedCount;
    }
    return words.slice(start);
}

function removeLeadingFlags(words: string[]): string[] {
    const flagsWithValue = new Set(["--cwd", "--prefix", "--dir", "-C", "--filter"]);
    let start = 0;
    while (start < words.length) {
        const isFlag = words[start].startsWith("-");
        if (!isFlag)
            break;
        const takesValue = flagsWithValue.has(words[start]);
        if (takesValue)
            start += 1;
        start += 1;
    }
    return words.slice(start);
}

function matchRunnerWord(word: string, runnerWords: string[], i: number): boolean {
    const isSameWord = word === runnerWords[i];
    if (isSameWord)
        // continue;
        return true;
    // "run test" also covers "run test:unit"; test:baseline filters known failures itself, so it stays untouched
    const followsRun = runnerWords[i - 1] === "run";
    const isNamedTestScript = word.startsWith("test:");
    const isBaselineScript = word === "test:baseline";
    const isRunOfTestScript = followsRun && isNamedTestScript;
    const isRunOfUnfilteredTestScript = isRunOfTestScript && !isBaselineScript;
    // if (isRunOfUnfilteredTestScript)
    //     continue;
    // return false;
    return isRunOfUnfilteredTestScript;
}

function matchOneRunner(words: string[], start: number, runnerWords: string[]): boolean {
    for (let i = 0; i < runnerWords.length; i++) {
        let word = (words[start + i] ?? "").split(/[<>]/)[0];
        const isProgramWord = i === 0;
        if (isProgramWord)
            word = basename(word);
        const isMatch = matchRunnerWord(word, runnerWords, i);
        if (!isMatch)
            return false;
    }
    return true;
}

function matchRunnerWords(words: string[], start: number): boolean {
    // The Bash path and the ctx_execute path both read this list.
    const testRunnerWords = [
        "jest", "vitest", "mocha", "pytest", "--test", "make test",
        "npm test", "npm t", "npm run test", "yarn test", "yarn run test",
        "pnpm test", "pnpm run test", "bun test", "bun run test",
    ];
    for (const runner of testRunnerWords) {
        const isMatch = matchOneRunner(words, start, runner.split(" "));
        if (isMatch)
            return true;
    }
    return false;
}

// Cuts code at quotes, commas and brackets, so spawn("bun", ["test"]) reads as: spawn bun test.
export function containsTestRunnerWord(text: string): boolean {
    const words = text.split(/[^\w./:-]+/);
    for (let i = 0; i < words.length; i++) {
        const isRunnerStart = matchRunnerWords(words, i);
        if (isRunnerStart)
            return true;
    }
    return false;
}

// // Leading VAR=value words are skipped; then the first words must be a JavaScript test runner.
// export function isRunner(words: string[]): boolean {
//   let start = 0;
//   for (; start < words.length; start++) {
//     const isAssignment = /^\w+=/.test(words[start]);
//     if (!isAssignment)
//       break;
//   }
//   words = words.slice(start);
//   const [first, second, third] = words;
//   // test:baseline runs the suite itself and applies the known-failures filter, so it stays untouched.
//   if (first === "npm") {
//     const isTestWord = second === "test";
//     const isTestAlias = second === "t";
//     const isRunWord = second === "run";
//     const isTestScript = /^test(:|$)/.test(third ?? "");
//     const isBaselineScript = third === "test:baseline";
//     const isRunOfTestScript = isRunWord && isTestScript;
//     const isRunOfUnfilteredTestScript = isRunOfTestScript && !isBaselineScript;
//     return isTestWord || isTestAlias || isRunOfUnfilteredTestScript;
//   }
//   const yarnLikeRunners = ["yarn", "pnpm", "bun"];
//   let isYarnLikeRunner = false;
//   for (let i = 0; i < yarnLikeRunners.length; i++) {
//     if (first === yarnLikeRunners[i]) {
//       isYarnLikeRunner = true;
//       break;
//     }
//   }
//   if (isYarnLikeRunner) {
//     // return second === "test";
//     const isTestWord = second === "test";
//     const isRunWord = second === "run";
//     const isTestScript = /^test(:|$)/.test(third ?? "");
//     const isBaselineScript = third === "test:baseline";
//     const isRunOfTestScript = isRunWord && isTestScript;
//     const isRunOfUnfilteredTestScript = isRunOfTestScript && !isBaselineScript;
//     return isTestWord || isRunOfUnfilteredTestScript;
//   }
//   const isNodeCommand = first === "node";
//   const isTsxCommand = first === "tsx";
//   const isNodeLikeCommand = isNodeCommand || isTsxCommand;
//   if (isNodeLikeCommand) {
//     // --test counts only before the script name, so node -e '... --test ...' stays untouched.
//     for (let i = 1; i < words.length; i++) {
//       const isTestFlag = words[i] === "--test";
//       if (isTestFlag)
//         return true;
//       const takesValue = NODE_FLAGS_WITH_VALUE.has(words[i]);
//       if (takesValue) {
//         i++;
//         continue;
//       }
//       const isFlag = words[i].startsWith("-");
//       if (!isFlag)
//         return false;
//     }
//     return false;
//   }
//   if (first === "npx")
//     return RUNNERS.has(second ?? "");
//   return RUNNERS.has(first ?? "");
// }

function countNodeFlagWords(word: string): number {
    const nodeFlagsWithValue = new Set(["--import", "--require", "-r", "--loader", "--experimental-loader"]);
    const takesValue = nodeFlagsWithValue.has(word);
    if (takesValue)
        return 2;
    const isFlag = word.startsWith("-");
    if (isFlag)
        return 1;
    return 0;
}

// --test counts only before the script name, so node -e '... --test ...' stays untouched.
function containsNodeTestFlag(restWords: string[]): boolean {
    // for (let i = 0; i < restWords.length; i++) {
    let i = 0;
    while (i < restWords.length) {
        const isTestFlag = restWords[i] === "--test";
        if (isTestFlag)
            return true;
        // const takesValue = NODE_FLAGS_WITH_VALUE.has(restWords[i]);
        // if (takesValue) {
        //     i++;
        //     continue;
        // }
        // const isFlag = restWords[i].startsWith("-");
        // if (!isFlag)
        const flagWordCount = countNodeFlagWords(restWords[i]);
        const isScriptName = flagWordCount === 0;
        if (isScriptName)
            return false;
        i += flagWordCount;
    }
    return false;
}

function isPythonModuleRunner(restWords: string[]): boolean {
    const isModuleRun = restWords[0] === "-m";
    if (isModuleRun)
        return isRunner(restWords.slice(1));
    return false;
}

function matchManagerCommandWords(programName: string, managerWords: string[]): boolean {
    const isRunWord = managerWords[0] === "run" || managerWords[0] === "run-script";
    if (isRunWord)
        return matchRunnerWords([programName, "run", ...removeLeadingFlags(managerWords.slice(1))], 0);
    return matchRunnerWords([programName, ...managerWords], 0);
}

function isPackageManagerRunner(programName: string, restWords: string[]): boolean {
    const launchWords = new Set(["exec", "x", "dlx"]);
    const managerWords = removeLeadingFlags(restWords);
    const isLaunch = launchWords.has(managerWords[0]);
    if (isLaunch)
        return isRunner(removeLeadingFlags(managerWords.slice(1)));
    const isYarn = programName === "yarn";
    if (isYarn) {
        // "yarn jest" runs the jest program
        const runsRunnerProgram = matchRunnerWords(managerWords, 0);
        if (runsRunnerProgram)
            return true;
    }
    return matchManagerCommandWords(programName, managerWords);
}

function isPythonOrManagerRunner(programName: string, commandWords: string[]): boolean {
    const packageManagers = new Set(["npm", "yarn", "pnpm", "bun"]);
    const restWords = commandWords.slice(1);
    const isPython = programName === "python" || programName === "python3";
    if (isPython)
        return isPythonModuleRunner(restWords);
    const isPackageManager = packageManagers.has(programName);
    if (isPackageManager)
        return isPackageManagerRunner(programName, restWords);
    return matchRunnerWords(commandWords, 0);
}

// The first real words of the command must be a test runner.
export function isRunner(words: string[]): boolean {
    const commandWords = removeLeadingWords(words);
    const programName = basename(commandWords[0] ?? "");
    const restWords = commandWords.slice(1);
    const isNodeCommand = programName === "node";
    const isTsxCommand = programName === "tsx";
    const isNodeLikeCommand = isNodeCommand || isTsxCommand;
    if (isNodeLikeCommand)
        return containsNodeTestFlag(restWords);
    const isPackageLauncher = programName === "npx" || programName === "bunx";
    if (isPackageLauncher)
        return isRunner(removeLeadingFlags(restWords));
    return isPythonOrManagerRunner(programName, commandWords);
}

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
// function isPackageScriptTestRun(words: string[], folder: string): boolean {
//     const [program, runWord, scriptName] = removeLeadingWords(words);
//     const isPackageManager = PACKAGE_MANAGERS.has(basename(program ?? ""));
//     if (isPackageManager) {
//         const isRunWord = runWord === "run";
//         if (isRunWord) {
//             const isBaselineScript = scriptName === "test:baseline";
//             if (!isBaselineScript)
//                 return containsTestRunnerWord(readPackageScript(folder, scriptName));
//         }
//     }
//     return false;
// }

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
// export function isTypedTestRun(command: string, folder: string): boolean {
//     const typedWords = splitSimpleCommands(command)[0];
//     const startsRunner = isRunner(typedWords);
//     if (startsRunner)
//         return true;
//     return isPackageScriptTestRun(typedWords, folder);
// }
export function isTypedTestRun(command: string): boolean {
    const typedWords = splitSimpleCommands(command)[0];
    return isRunner(typedWords);
}

// const SHELLS = new Set(["bash", "sh", "zsh"]);

function isShellScriptCommand(words: string[]): boolean {
    const shells = new Set(["bash", "sh", "zsh"]);
    const isShell = shells.has(words[0]);
    const flag = words[1] ?? "";
    const startsWithDash = flag.startsWith("-");
    const isLongFlag = flag.startsWith("--");
    const hasCommandLetter = flag.includes("c");
    const isDashFlagWithC = startsWithDash && hasCommandLetter;
    const isCommandFlag = isDashFlagWithC && !isLongFlag;
    const isShellScript = isShell && isCommandFlag;
    return isShellScript;
}

// bash -c "a && b" becomes the simple commands of "a && b", in place.
function parseShellScripts(commands: string[][]): string[][] {
    const result: string[][] = [];
    for (const words of commands) {
        const isShellScript = isShellScriptCommand(words);
        if (isShellScript) {
            const script = words.slice(2).join(" ");
            result.push(...parseShellScripts(splitSimpleCommands(script)));
        }
        else if (words[0] === "eval")
            result.push(...parseShellScripts(splitSimpleCommands(words.slice(1).join(" "))));
        else
            result.push(words);
    }
    return result;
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
