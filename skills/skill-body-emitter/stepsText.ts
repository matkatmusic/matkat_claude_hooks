// The first part of the instructions file: the background, the stop checks and the steps.
export interface StepsValues {
    exampleFolder: string;
    handoffFolder: string;
    skillFolder: string;
    skillFile: string;
    targetScript: string;
    backupPath: string;
    newBodyPath: string;
    searchCommand: string;
    diffCommand: string;
    startCommand: string;
    restoreCommand: string;
    sessionName: string;
}

function buildBackgroundText(): string {
    return `# Convert a skill to the SkillBodyEmitter format

## Background

Skill bodies contain prose with placeholders and dynamic-injection blocks. \x20
- Problem statement: Prose containing placeholders can be interpreted incorrectly. \x20
- Solution statement: Executable code cannot be interpreted incorrectly. \x20
- Process: This conversion process makes a skill's body into a dynamic-injection block that returns the skill's body with every placeholder replaced with its actual value.  Placeholders and commands in skill bodies that can be executed directly before the agent reads the skill body are executed directly, and their outputs are sent back to the agent as part of the skill body.\x20

`;
}

function buildBasicExampleText(exampleFolder: string): string {
    return `## Basic Conversion Example:
Read \`${exampleFolder}/SKILL-old.md\` first.
Then read \`${exampleFolder}/SKILL-new.md\`
Then read \`${exampleFolder}/skillBodyEmitter.ts\`
Then read \`${exampleFolder}/skillBodyEmitter.test.ts\`.

In the rewritten skill, \`SKILL.md\` holds one dynamic-injection block that runs \`skillBodyEmitter.ts\`. The script prints the whole skill body with every placeholder value filled in.

`;
}

function buildRealWorldExampleText(handoffFolder: string): string {
    return `## Real-world example

Then read the proven example. It is in the folder \`${handoffFolder}\`: \`${handoffFolder}/SKILL.md\`, \`${handoffFolder}/skillBodyEmitter.ts\` and \`${handoffFolder}/skillBodyEmitter.test.ts\`.

`;
}

function buildStopChecksText(): string {
    return `## Stop checks

Do these checks before you change a file. When a check says stop, tell the user why. Change nothing.

- The skill body says that a hook does the work: stop.

A shell line or a computed value can need the typed text (\`$ARGUMENTS\`, \`$ARGUMENTS[N]\` or \`$N\`). This is not a reason to stop. The block passes the typed text with a heredoc. See the section \`New SKILL.md\`.

When the skill folder is a symbolic link, warn the user: the printed paths can differ from the \`allowed-tools\` patterns.

`;
}

function buildStepsOneToThreeText(skillFolder: string, skillFile: string, backupPath: string, searchCommand: string): string {
    return `## Steps

1. Accept a skill folder or its \`SKILL.md\`. Do the stop checks.
2. The script already copied \`${skillFile}\` to \`${backupPath}\`. Git cannot restore changes that are not committed. Run \`${searchCommand}\` to find tests and code that read this \`${skillFile}\`.
3. Write \`${skillFolder}/skillBodyEmitter.test.ts\`. Follow the rules of the section \`Test rules\`. Run it and see it fail. Give each test \`{ timeout: 30000 }\`. Test these behaviors:
    - The body holds no value that is not filled in.
    - Each computed value is correct.
    - Each printed command matches an \`allowed-tools\` pattern.
    - The script throws only when a necessary input is missing.
`;
}

function buildStepsFourToSixText(skillFile: string, targetScript: string, newBodyPath: string, diffCommand: string): string {
    return `4. Write \`${targetScript}\`. Follow the rules of the section \`Script rules\`. Run the tests until they pass.
5. Save the body that the new script prints to \`${newBodyPath}\`. Then give the user this command to run in the terminal. The command shows the differences from the old skill: \`${diffCommand}\`
6. Change \`${skillFile}\` last. The skill can be live now. Follow the section \`New SKILL.md\`. Run the tests again.
`;
}

function buildStepSevenStartText(startCommand: string): string {
    return `7. Do one real run in a test chat. Do these sub-steps in order:

    a. When the skill sends, pushes or deletes something, ask the user before this run.
    b. Start the test chat. The command sets permission mode \`default\`:
       \`\`\`bash
       ${startCommand}
       \`\`\`
`;
}

function buildStepSevenRunText(restoreCommand: string): string {
    return `    c. Do one real run of the skill yourself in the test chat. Do not leave this run to the user.
    d. When the run fails, put the copy of step 2 back at once:
       \`\`\`bash
       ${restoreCommand}
       \`\`\`
`;
}

function buildStepSevenCloseText(sessionName: string): string {
    return `    e. Close the test chat:
       \`\`\`bash
       tmux kill-session -t ${sessionName}
       \`\`\`
       Wait a few seconds. Then run the check. The check must print nothing:
       \`\`\`bash
       pgrep -fl 'name ${sessionName}'
       \`\`\`
`;
}

function buildStepSevenEndText(): string {
    return `    f. When you cannot do the run, say that the run is not done. Give the user the command of sub-step b.

`;
}

export function buildStepsText({ exampleFolder, handoffFolder, skillFolder, skillFile, targetScript, backupPath, newBodyPath, searchCommand, diffCommand, startCommand, restoreCommand, sessionName }: StepsValues): string {
    const parts = [
        buildBackgroundText(),
        buildBasicExampleText(exampleFolder),
        buildRealWorldExampleText(handoffFolder),
        buildStopChecksText(),
        buildStepsOneToThreeText(skillFolder, skillFile, backupPath, searchCommand),
        buildStepsFourToSixText(skillFile, targetScript, newBodyPath, diffCommand),
        buildStepSevenStartText(startCommand),
        buildStepSevenRunText(restoreCommand),
        buildStepSevenCloseText(sessionName),
        buildStepSevenEndText(),
    ];
    return parts.join("");
}
