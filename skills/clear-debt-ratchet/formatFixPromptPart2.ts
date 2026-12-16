import type { FixFacts } from "./buildFixPrompt.ts";
import { formatCheckSection } from "./formatCheckSection.ts";
import { formatTestKeepSection } from "./formatDebtCheck.ts";
import { formatExportedValueSection } from "./formatExportedValueSection.ts";
// import { formatEditedFileLines, formatEslintSection, formatRenameSection, formatLoopSection, formatLongLineSection, formatNewTestSection } from "./formatFixPrompt.ts";
import { formatEditedFileLines, formatRenameSection, formatLoopSection, formatNewTestSection } from "./formatFixPrompt.ts";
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

export function formatFixPrompt(facts: FixFacts): string {
    const lines = formatEditedFileLines(facts);
    lines.push(
        // ...formatEslintSection(facts),
        ...formatRenameSection(facts),
        ...formatExportedValueSection(facts),
        ...formatLoopSection(facts),
        ...getPythonTopLevelRuleLines(facts),
        // ...formatLongLineSection(facts),
        // ...formatNewTestSection(facts), ...formatDebtCheckSection(facts.checkCommand, facts.sourcePath),
        ...formatNewTestSection(facts), ...formatCheckSection(facts),
        ...formatTestKeepSection(), ...getPythonTestKeepLines(facts),
        ...getTestRunRuleLines(),
    );
    return `${lines.join("\n")}\n`;
}
