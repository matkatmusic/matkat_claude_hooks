import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import type { FixFacts } from "./buildFixPrompt.ts";
import { formatCheckSection } from "./formatCheckSection.ts";
import { formatTestKeepSection } from "./formatDebtCheck.ts";
import { formatExportedValueSection } from "./formatExportedValueSection.ts";
// import { formatEditedFileLines, formatEslintSection, formatRenameSection, formatLoopSection, formatLongLineSection, formatNewTestSection } from "./formatFixPrompt.ts";
// import { formatEditedFileLines, formatRenameSection, formatLoopSection, formatNewTestSection } from "./formatFixPrompt.ts";
import { formatConditionSection, formatEditedFileLines, formatInlineFunctionSection, formatRenameSection, formatLoopSection, formatNewTestSection } from "./formatFixPrompt.ts";
import { getPythonTestKeepLines, getPythonTopLevelRuleLines } from "./formatPythonFixSections.ts";

function getTestRunRuleLines(): string[] {
    return [
        "",
        // "Do not run tests.",
        "When you make or change a test file, run that test file alone.",
        "Use the way that this project has to run one test file.",
        "When a hook blocks the command and gives a monitor command, run the monitor command. Then read the log.",
        // "Repair until that test file passes. Do not run other test files.",
        "When a test that you wrote fails, repair the test. Do not change what the source code does to make a new test pass.",
        "When a test from before your edit fails now, your edit has a fault. Repair your edit.",
        "Repair until that test file passes, within these limits. Do not run other test files.",
        "A test file with only comment lines has no test. Do not run it.",
        "Do not commit and do not stage.",
        "Do not overwrite or remove a file that you did not make in this job. When a file that you must write already exists, stop and say so in your report.",
    ];
}

// checkJob.ts runs the Python tests of a picks job, so the helper gets no order to run them.
function getProgramTestRuleLines(): string[] {
    return [
        "",
        "When a test that you wrote fails, repair the test. Do not change what the source code does to make a new test pass.",
        "When a test from before your edit fails now, your edit has a fault. Repair your edit.",
        "Do not commit and do not stage.",
        "Do not overwrite or remove a file that you did not make in this job. When a file that you must write already exists, stop and say so in your report.",
    ];
}

function getTestRuleLinesOfJob(facts: FixFacts): string[] {
    const isRunByProgram = facts.asksForPicks === true && isPythonFile(facts.sourcePath);
    if (isRunByProgram)
        return getProgramTestRuleLines();
    return getTestRunRuleLines();
}

export function formatFixPrompt(facts: FixFacts): string {
    const lines = formatEditedFileLines(facts);
    lines.push(
        // ...formatEslintSection(facts),
        ...formatRenameSection(facts),
        ...formatExportedValueSection(facts),
        ...formatLoopSection(facts),
        ...formatConditionSection(facts),
        ...formatInlineFunctionSection(facts),
        ...getPythonTopLevelRuleLines(facts),
        // ...formatLongLineSection(facts),
        // ...formatNewTestSection(facts), ...formatDebtCheckSection(facts.checkCommand, facts.sourcePath),
        ...formatNewTestSection(facts), ...formatCheckSection(facts),
        ...formatTestKeepSection(), ...getPythonTestKeepLines(facts),
        // ...getTestRunRuleLines(),
        ...getTestRuleLinesOfJob(facts),
    );
    return `${lines.join("\n")}\n`;
}
