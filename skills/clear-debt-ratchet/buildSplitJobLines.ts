// The words that tell a helper how to split one long file. The workflow and the walker share them.
import { formatProgramCheckSection } from "./formatCheckSection.ts";

function listMoveRuleLines(path: string, maxFileLinesText: string): string[] {
    return [
        `Split the file ${path} into files that each have fewer than ${maxFileLinesText} lines.`,
        "Obey each rule below.",
        "Rules for all files:",
        "- Move code only. Do not change what the code does.",
        "- You can add an export or an import that the move needs.",
        "- Before the split, write a list of each function name and each test name in the old file.",
        "- After the split, make sure that each name on the list is in exactly one file.",
        `- Count the lines of each new file with \`wc -l\`. Each new file must have fewer than ${maxFileLinesText} lines.`,
        "- Update every import of the moved code. Find the imports with `rg`.",
    ];
}

function listTestRuleLines(): string[] {
    return [
        "- Do not write a new test.",
        "- Do not change a check of a test. Do not remove a check of a test. Never make an assert weaker.",
        "- A test can replace functions of a module (by attribute assignment or module.__dict__.update). A test can copy one script file into a temporary folder. These tests can break after a split.",
        "- You can change this helper code of a test so that it points to the module that now holds the code, or copies each new file.",
    ];
}

function listSourceFileLines(): string[] {
    return [
        "Rules when the file is not a test file:",
        "- Each new part needs its own test file in the same folder: <part>.test.ts for a TypeScript part, test_<part>.py for a Python part.",
        "- Move each test that checks the code of a part to the test file of that part. Keep each test that checks the code that stays in the old file.",
        "- When no test checks a part, write no test for it. The next fix step writes it.",
        "- The program splitLongFiles.ts moves the tests of a TypeScript file only. Move the tests of a Python file yourself.",
    ];
}

function listTestFileLines(): string[] {
    return [
        "Rules when the file is a test file:",
        "- Each new test file must pass when it runs alone.",
        "- Each new test file must pass when all new test files run at the same time.",
        "- Give each new test file the setup that its tests need: the imports, the page setup and the loaded state.",
        "- A test can need setup that an earlier test did. Add that setup to the new file of the test. Setup code has no check.",
        "- The old file can use one folder name, one lock file or one container name for all tests. Give each new file its own name.",
        "- A test can find folders or containers by the first part of a name. Give each new file its own first part.",
    ];
}

function listPythonLines(): string[] {
    return [
        "Rules for Python files:",
        "- Give each new file a camelCase name, like parseDebtLog.py.",
        "- A test file holds only imports and test_ functions. Helpers go in a file whose first line is # test-helpers.",
        "- Do not import or run a new source file to check it.",
        "- Keep the old test file. Leave at least one test in it. Never remove the old test file.",
        "- Write each import by name. The line `from x import *` gives the messages F403 and F405.",
        "- Do not copy a #! first line to a new part. A file with a #! first line needs its own main() function.",
        "- A function name starts with a verb of FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder. The verb restore is not in the list: use reset.",
    ];
}

function listTestRunLines(): string[] {
    return [
        "Test run:",
        "- Run only the test files that you made or changed. Run each of these files alone.",
        "- Use the command that the project uses to run one test file.",
        "- When a hook blocks the test command and gives a monitor command, run the monitor command. Then read the log.",
        "- When a test file fails, repair its setup. Then run the file again. Do this until the file passes.",
        "- Then run all new test files at the same time, in one command. Do this one time.",
        "- Do not run other test files.",
        "- When the project has no way to run one test file, run no test. Say this in your report.",
        "When you cannot split the file and obey these rules, leave the file unchanged. Say why in your report.",
    ];
}

function listSplitRuleLines(path: string, maxFileLinesText: string): string[] {
    const lines = [...listMoveRuleLines(path, maxFileLinesText), ...listTestRuleLines(), ...listSourceFileLines(), ...listTestFileLines()];
    const isPythonFile = path.endsWith(".py");
    if (isPythonFile)
        lines.push(...listPythonLines());
    return lines;
}

// The limit is text: the workflow puts a name in its place before the run.
export function buildSplitJobLines(path: string, maxFileLinesText: string): string[] {
    return [...listSplitRuleLines(path, maxFileLinesText), ...listTestRunLines()];
}

// A program runs the checks of a walker job, so it has no 'Test run:' part.
export function buildWalkerSplitJobLines(path: string, maxFileLinesText: string): string[] {
    const giveUpLine = listTestRunLines().at(-1)!;
    return [...listSplitRuleLines(path, maxFileLinesText), giveUpLine, ...formatProgramCheckSection(path)];
}
