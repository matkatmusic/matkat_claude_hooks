// The "Test rules" section of the instructions file.
export interface TestRulesValues {
    handoffFolder: string;
    targetScript: string;
    skillFile: string;
    copyFolderParts: string;
    replaceSentence: string;
}

function buildFunctionRulesText(handoffFolder: string, targetScript: string): string {
    return `## Test rules

Which function a test calls:

- Call the exported build function of the script, as demonstrated with \`buildSkillBody\` in \`${handoffFolder}/skillBodyEmitter.ts\`. The build function gets its inputs as parameters and returns the body.
- Run \`${targetScript}\` as a program only for the exit code tests and for the printed command test.

`;
}

function buildInputRulesText(): string {
    return `Which inputs a test gives:

- A temporary folder.
- A fixed date.
- Fixed system values, for example a fixed session id.
- Typed text, when the skill takes typed text.

`;
}

function buildEachFunctionRulesText(): string {
    return `For each function that needs to have a test written for it:
- Read the function body before you think of what to test, so you can test for an expected value.
- Test one behavior only per test function.
- Write many small tests, do not write one large test.
- Write one plain-language comment for each step in the test body.
- Call the real function being tested in the test body.
- Assert on a real value that the function returns or writes.
- Assert on boundary value inputs and edge-case inputs to ensure expected behavior.
- Do not assert on prompt wording or message wording.
`;
}

function buildBodyAssertionRulesText(): string {
    return `- Assert on the computed values in the body, not on the fixed sentences of the body.
- Name each test \`test_<behavior>\`.

`;
}

function buildAllowedToolsIntroText(handoffFolder: string): string {
    return `How to check that the printed commands match the \`allowed-tools\` entries, as \`assertPrintedCommandsMatchTheAllowedTools\` does in \`${handoffFolder}/skillBodyEmitter.test.ts\`:

This code goes in the test file. It collects each bun command of the \`allowed-tools\` entries of SKILL.md. The test then checks that the printed body holds each command.

`;
}

function buildAllowedToolsCodeStartText(targetScript: string, copyFolderParts: string): string {
    return `\`\`\`ts
const pluginRoot = join(realpathSync(mkdtempSync(join(tmpdir(), "plugin test "))), "plugin copy");
const skillFolder = join(pluginRoot, ${copyFolderParts});
mkdirSync(skillFolder, { recursive: true });
cpSync(${JSON.stringify(targetScript)}, join(skillFolder, "skillBodyEmitter.ts"));
// Copy each other file that the script reads in the same way.
const result = spawnSync(process.execPath, [join(skillFolder, "skillBodyEmitter.ts")], { cwd: pluginRoot, encoding: "utf8" });
`;
}

function buildAllowedToolsCodeEndText(skillFile: string): string {
    return `assert.equal(result.status, 0, result.stderr);
const skillText = readFileSync(${JSON.stringify(skillFile)}, "utf8");
const commands: string[] = [];
for (const match of skillText.matchAll(/Bash\\((bun "[^"]+") \\*\\)/g)) {
    const isEmitter = match[1]!.includes("skillBodyEmitter");
    if (!isEmitter)
        commands.push(match[1]!);
}
\`\`\`
`;
}

function buildReplaceSentenceText(replaceSentence: string): string {
    return `${replaceSentence}
Then assert the number of entries. Then assert that the printed body holds each command.

`;
}

export function buildTestRulesText({ handoffFolder, targetScript, skillFile, copyFolderParts, replaceSentence }: TestRulesValues): string {
    const parts = [
        buildFunctionRulesText(handoffFolder, targetScript),
        buildInputRulesText(),
        buildEachFunctionRulesText(),
        buildBodyAssertionRulesText(),
        buildAllowedToolsIntroText(handoffFolder),
        buildAllowedToolsCodeStartText(targetScript, copyFolderParts),
        buildAllowedToolsCodeEndText(skillFile),
        buildReplaceSentenceText(replaceSentence),
    ];
    return parts.join("");
}
