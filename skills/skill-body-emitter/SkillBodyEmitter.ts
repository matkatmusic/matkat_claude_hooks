#!/usr/bin/env bun
// Checks the typed skill path, saves a copy of its SKILL.md, writes the steps file, and prints a short note.
// Use: bun SkillBodyEmitter.ts <session id>, with the typed skill path on stdin.
import { spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { isBlockedParentModel } from "../../block-parent-edits/blockParentEdits.ts";

// The shell does not see the typed text, so the outer quote marks and `~/` are handled here.
function readTypedPath(typedText: string): string {
    const unquotedPath = typedText.trim().replace(/^(["'])(.*)\1$/, "$2");
    return unquotedPath.replace(/^~\//, `${homedir()}/`);
}

function wrapInQuotes(shellWord: string): string {
    return `'${shellWord.replaceAll("'", "'\\''")}'`;
}

// The commands of each ```! block and of each inline !`command`.
function listShellParts(skillText: string): string[] {
    const shellParts: string[] = [];
    for (const match of skillText.matchAll(/^[ \t]*```![ \t]*\r?\n([\s\S]*?)```/gm))
        shellParts.push(match[1]!);
    for (const match of skillText.matchAll(/(?:^|\s)!`([^`\n]+)`/gm))
        shellParts.push(match[1]!);
    return shellParts;
}

function isInPluginCache(skillFolder: string, pluginCacheRoot: string): boolean {
    const hasCacheRoot = existsSync(pluginCacheRoot);
    if (!hasCacheRoot)
        return false;
    return realpathSync(skillFolder).startsWith(`${realpathSync(pluginCacheRoot)}/`);
}

// An empty reason means that each check passed.
function findStopReason(typedPath: string, isForced: boolean, skillFolder: string, pluginCacheRoot: string): string {
    const hasTypedPath = typedPath !== "";
    if (!hasTypedPath)
        return "No skill path is given.";
    const hasSkillFolder = existsSync(skillFolder);
    if (!hasSkillFolder)
        return `The path does not exist: \`${skillFolder}\``;
    const skillFile = `${skillFolder}/SKILL.md`;
    const hasSkillFile = existsSync(skillFile);
    if (!hasSkillFile)
        return `The folder has no \`SKILL.md\`: \`${skillFolder}\``;
    const isCachedSkill = isInPluginCache(skillFolder, pluginCacheRoot);
    if (isCachedSkill)
        return `The skill is in the plugin cache. An update overwrites the skill: \`${skillFolder}\``;
    let isConverted = false;
    for (const shellPart of listShellParts(readFileSync(skillFile, "utf8"))) {
        const runsEmitter = shellPart.includes("SkillBodyEmitter.ts");
        if (runsEmitter)
            isConverted = true;
    }
    if (isConverted)
        return `\`${skillFile}\` already runs \`SkillBodyEmitter.ts\` in a block. The skill is already in this format.`;
    const hasScript = existsSync(`${skillFolder}/SkillBodyEmitter.ts`);
    if (hasScript)
        return `A file \`${skillFolder}/SkillBodyEmitter.ts\` exists, but \`${skillFile}\` does not run it. Do not overwrite the file.`;
    // --force passes only the check below.
    if (isForced)
        return "";
    const skillBodyText = readFileSync(skillFile, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
    const hasShellPart = listShellParts(skillBodyText).length > 0;
    const hasValueName = skillBodyText.includes("${");
    const hasValueToCompute = hasShellPart || hasValueName;
    if (!hasValueToCompute)
        return `Nothing to compute: \`${skillFile}\` has no !\`command\`, no \`\${...}\` and no \`\`\`\` \`\`\`! \`\`\`\` block. To convert the skill anyway, the user types \`/skill-body-emitter ${skillFolder} --force\`.`;
    return "";
}

// An empty path means that the skill is not in a plugin.
function findPluginFolder(folder: string): string {
    const hasPluginFile = existsSync(`${folder}/.claude-plugin/plugin.json`);
    if (hasPluginFile)
        return folder;
    const isFileSystemRoot = dirname(folder) === folder;
    if (isFileSystemRoot)
        return "";
    return findPluginFolder(dirname(folder));
}

function readGitTop(skillFolder: string): string {
    const result = spawnSync("git", ["-C", skillFolder, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    const isInRepository = result.status === 0;
    if (!isInRepository)
        throw new Error(`The target skill is not inside a git repository: ${skillFolder}\n${result.stderr}`);
    return result.stdout.trimEnd();
}

// --no-index: a tracked file in the folder must not hide the rule.
function isIgnoredByGit(projectTop: string, folder: string): boolean {
    const check = spawnSync("git", ["-C", projectTop, "check-ignore", "-q", "--no-index", folder], { encoding: "utf8" });
    const isIgnored = check.status === 0;
    if (isIgnored)
        return true;
    const isNotIgnored = check.status === 1;
    if (isNotIgnored)
        return false;
    throw new Error(`git check-ignore failed in ${projectTop}: ${check.stderr}`);
}

function addGitignoreLine(projectTop: string): void {
    const gitignorePath = `${projectTop}/.gitignore`;
    const ignoreLine = ".claude_hooks/skill-body-emitter/";
    const isIgnored = isIgnoredByGit(projectTop, ignoreLine);
    if (isIgnored)
        return;
    const hasGitignore = existsSync(gitignorePath);
    const text = hasGitignore ? readFileSync(gitignorePath, "utf8") : "";
    const isEmptyText = text === "";
    const hasEndingNewline = text.endsWith("\n");
    const isAtLineStart = isEmptyText || hasEndingNewline;
    const separator = isAtLineStart ? "" : "\n";
    appendFileSync(gitignorePath, `${separator}${ignoreLine}\n`);
}

// Old SKILL.md body, disabled on 2026-12-07. The live text is in buildSkillBody.
// Read `conversion-steps.md` next to this file and follow it. The skill path is the text after ARGUMENTS.
// Old lines of conversion-steps.md that the script now does or replaces, disabled on 2026-12-07.
// Lines 26 to 30 and 32 are now checks in findStopReason and buildSkillBody:
// - No skill path is given: stop.
// - The path does not exist, or the folder has no `SKILL.md`: stop.
// - The skill is under `~/.claude/plugins/cache`: stop. An update overwrites the skill.
// - `SKILL.md` already runs `SkillBodyEmitter.ts` in a block: stop. The skill is already in this format.
// - A file `SkillBodyEmitter.ts` exists, but `SKILL.md` does not run it: stop. Do not overwrite the file.
// - The skill has no !`command`, no `${...}` and no ```! block: there is nothing to compute.
// Line 41: 2. Copy `SKILL.md` into the scratchpad folder.
// Lines 79 to 81:
// 1. Copy the script and the files that it reads into a copy of the plugin in a temporary folder.
// 2. Run the copied script as a program. Assert that it exits with 0.
// 3. Read the `Bash(...)` entries of `SKILL.md`. Leave out the entry of the script itself.
// Line 105: The block passes only the system values that the script uses.
// When the script does not use `"${CLAUDE_SESSION_ID}"`, leave it out of the examples.
// The block holds a heredoc and `$ARGUMENTS` only when the script needs the typed text.
// Lines 127 to 135: For a script that needs the typed text: (the third block example)
// Line 137: - Replace `SKILLNAMEEOF` with an end word made from the skill name, for example `TACKLETASKSEOF`.
// Line 140: - The entry is the same as above. It also allows the heredoc.

// Step 8 of the steps file, disabled on 2026-12-07. The two notes in main now do the cleanup.
// 8. When the conversion is complete, remove the backup file.

// Old lines of the steps file, disabled on 2026-12-07 after the user's review.
// Steps 3 to 5:
// 3. Write `SkillBodyEmitter.test.ts` in the skill folder.
// 4. Write `${targetScript}` in the skill folder.
// 5. Compare the printed body with the old body, with the old values filled in. Show the user every difference.
// Step 7:
// 7. Do one real run yourself in a test chat with permission mode `default`. Do not leave this run to the user. For a skill in a plugin, start the test chat with `--plugin-dir <plugin folder>`. Close the test chat after the run. When the run fails, put the copy of step 2 back at once: `${restoreCommand}`. When the skill sends, pushes or deletes something, ask the user before this run. When you cannot do the run, say that the run is not done. Give the user the full command that starts the test chat.
//     Start the test chat: `${startCommand}`
//     Close the test chat: `tmux kill-session -t ${sessionName}`
//     Wait a few seconds. Then run the check. The check must print nothing: `pgrep -fl 'name ${sessionName}'`
// Test rules:
// - Call the exported build function of the script, as `buildSkillBody` in `${handoffFolder}`. The build function gets its inputs as parameters and returns the body.
// - Run the script as a program only for the exit code tests and for the printed command test.
// How to write a test body:
// - Read the function body first. Then you know the value to expect.
// - Test one behavior in each test. Write many small tests, not one large test.
// - Write one plain-language comment for each step.
// - Call the real function.
// - Assert on a real value that the function returns or writes.
// - Use boundary inputs and edge case inputs.
// 4. Put the skill folder of the copy in place of `${CLAUDE_SKILL_DIR}`.
// 5. Assert the number of entries. Then assert that the printed body holds each command.
// New SKILL.md:
// For a skill in a plugin (a folder above it holds `.claude-plugin/plugin.json`):
//     bun "${CLAUDE_PLUGIN_ROOT}/skills/<skill folder>/SkillBodyEmitter.ts" <<'HEREDOC'
// For a skill outside a plugin:
//     bun "${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts" <<'HEREDOC'
// - Outside a plugin, use `${CLAUDE_SKILL_DIR}` for the path.

export interface Instructions {
    stopBody: string;
    instructionsPath: string;
    backupPath: string;
    newBodyPath: string;
}

// An empty path means no log: the first message of a chat runs before its log exists.
function findChatLog(sessionId: string): string {
    const projectsFolder = `${homedir()}/.claude/projects`;
    for (const projectName of readdirSync(projectsFolder)) {
        const chatLog = `${projectsFolder}/${projectName}/${sessionId}.jsonl`;
        const hasChatLog = existsSync(chatLog);
        if (hasChatLog)
            return chatLog;
    }
    return "";
}

// A failed check gives a stop body and writes no file.
export function generateInstructionsFile(typedText: string, workingFolder: string, pluginCacheRoot: string): Instructions {
    const forceFlag = /^--force(\s+|$)|\s+--force$/;
    const trimmedText = typedText.trim();
    const isForced = forceFlag.test(trimmedText);
    const typedPath = readTypedPath(trimmedText.replace(forceFlag, ""));
    const fullPath = resolve(workingFolder, typedPath);
    const isTypedSkillFile = basename(fullPath) === "SKILL.md";
    const skillFolder = isTypedSkillFile ? dirname(fullPath) : fullPath;
    const stopReason = findStopReason(typedPath, isForced, skillFolder, pluginCacheRoot);
    const isStopped = stopReason !== "";
    if (isStopped) {
        const stopBody = `# Convert a skill to the SkillBodyEmitter format

Stop. ${stopReason}
Tell the user why. Change nothing.
`;
        return { stopBody, instructionsPath: "", backupPath: "", newBodyPath: "" };
    }

    const skillName = basename(skillFolder);
    const skillFile = `${skillFolder}/SKILL.md`;
    const targetScript = `${skillFolder}/SkillBodyEmitter.ts`;
    const gitTop = readGitTop(skillFolder);
    const backupFolder = `${gitTop}/.claude_hooks/skill-body-emitter`;
    const backupPath = `${backupFolder}/${skillName}-SKILL.md`;
    addGitignoreLine(gitTop);
    mkdirSync(backupFolder, { recursive: true });
    copyFileSync(skillFile, backupPath);

    const exampleFolder = `${import.meta.dirname}/example`;
    const handoffFolder = resolve(import.meta.dirname, "../handoff-state");
    const restoreCommand = `cp ${wrapInQuotes(backupPath)} ${wrapInQuotes(skillFile)}`;
    const newBodyPath = `${backupFolder}/${skillName}-new-body.md`;
    const diffCommand = `git diff --no-index ${wrapInQuotes(backupPath)} ${wrapInQuotes(newBodyPath)}`;
    const searchCommand = `rg -n --hidden -g '!.git' -F -e ${wrapInQuotes(skillName)} ${wrapInQuotes(gitTop)}`;
    const sessionName = `skill-test-${skillName.replace(/[^A-Za-z0-9_-]/g, "-")}`;
    let startCommand = `tmux new-session -d -s ${sessionName} -x 200 -y 2000 -c ${wrapInQuotes(gitTop)} claude --permission-mode default --name ${sessionName}`;
    const pluginFolder = findPluginFolder(skillFolder);
    const isPluginSkill = pluginFolder !== "";
    if (isPluginSkill)
        startCommand += ` --plugin-dir ${wrapInQuotes(pluginFolder)}`;
    let blockScriptPath = "${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts";
    let copyFolderParts = `"skills", ${JSON.stringify(skillName)}`;
    let replaceSentence = "Then put the skill folder of the copy in place of `${CLAUDE_SKILL_DIR}`.";
    if (isPluginSkill) {
        const folderInPlugin = relative(pluginFolder, skillFolder);
        blockScriptPath = `\${CLAUDE_PLUGIN_ROOT}/${join(folderInPlugin, "SkillBodyEmitter.ts")}`;
        copyFolderParts = JSON.stringify(folderInPlugin);
        replaceSentence = "Then put the plugin root of the copy in place of `${CLAUDE_PLUGIN_ROOT}`.";
    }

    const instructionsPath = `${backupFolder}/${skillName}-instructions.md`;
    writeFileSync(instructionsPath, `# Convert a skill to the SkillBodyEmitter format

## Background

Skill bodies contain prose with placeholders and dynamic-injection blocks. \x20
- Problem statement: Prose containing placeholders can be interpreted incorrectly. \x20
- Solution statement: Executable code cannot be interpreted incorrectly. \x20
- Process: This conversion process makes a skill's body into a dynamic-injection block that returns the skill's body with every placeholder replaced with its actual value.  Placeholders and commands in skill bodies that can be executed directly before the agent reads the skill body are executed directly, and their outputs are sent back to the agent as part of the skill body.\x20

## Basic Conversion Example:
Read \`${exampleFolder}/SKILL-old.md\` first.
Then read \`${exampleFolder}/SKILL-new.md\`
Then read \`${exampleFolder}/SkillBodyEmitter.ts\`
Then read \`${exampleFolder}/SkillBodyEmitter.test.ts\`.

In the rewritten skill, \`SKILL.md\` holds one dynamic-injection block that runs \`SkillBodyEmitter.ts\`. The script prints the whole skill body with every placeholder value filled in.

## Real-world example

Then read the proven example. It is in the folder \`${handoffFolder}\`: \`${handoffFolder}/SKILL.md\`, \`${handoffFolder}/SkillBodyEmitter.ts\` and \`${handoffFolder}/SkillBodyEmitter.test.ts\`.

## Stop checks

Do these checks before you change a file. When a check says stop, tell the user why. Change nothing.

- The skill body says that a hook does the work: stop.

A shell line or a computed value can need the typed text (\`$ARGUMENTS\`, \`$ARGUMENTS[N]\` or \`$N\`). This is not a reason to stop. The block passes the typed text with a heredoc. See the section \`New SKILL.md\`.

When the skill folder is a symbolic link, warn the user: the printed paths can differ from the \`allowed-tools\` patterns.

## Steps

1. Accept a skill folder or its \`SKILL.md\`. Do the stop checks.
2. The script already copied \`${skillFile}\` to \`${backupPath}\`. Git cannot restore changes that are not committed. Run \`${searchCommand}\` to find tests and code that read this \`${skillFile}\`.
3. Write \`${skillFolder}/SkillBodyEmitter.test.ts\`. Follow the rules of the section \`Test rules\`. Run it and see it fail. Give each test \`{ timeout: 30000 }\`. Test these behaviors:
    - The body holds no value that is not filled in.
    - Each computed value is correct.
    - Each printed command matches an \`allowed-tools\` pattern.
    - The script throws only when a necessary input is missing.
4. Write \`${targetScript}\`. Follow the rules of the section \`Script rules\`. Run the tests until they pass.
5. Save the body that the new script prints to \`${newBodyPath}\`. Then give the user this command to run in the terminal. The command shows the differences from the old skill: \`${diffCommand}\`
6. Change \`${skillFile}\` last. The skill can be live now. Follow the section \`New SKILL.md\`. Run the tests again.
7. Do one real run in a test chat. Do these sub-steps in order:

    a. When the skill sends, pushes or deletes something, ask the user before this run.
    b. Start the test chat. The command sets permission mode \`default\`:
       \`\`\`bash
       ${startCommand}
       \`\`\`
    c. Do one real run of the skill yourself in the test chat. Do not leave this run to the user.
    d. When the run fails, put the copy of step 2 back at once:
       \`\`\`bash
       ${restoreCommand}
       \`\`\`
    e. Close the test chat:
       \`\`\`bash
       tmux kill-session -t ${sessionName}
       \`\`\`
       Wait a few seconds. Then run the check. The check must print nothing:
       \`\`\`bash
       pgrep -fl 'name ${sessionName}'
       \`\`\`
    f. When you cannot do the run, say that the run is not done. Give the user the command of sub-step b.

## Test rules

Which function a test calls:

- Call the exported build function of the script, as demonstrated with \`buildSkillBody\` in \`${handoffFolder}/SkillBodyEmitter.ts\`. The build function gets its inputs as parameters and returns the body.
- Run \`${targetScript}\` as a program only for the exit code tests and for the printed command test.

Which inputs a test gives:

- A temporary folder.
- A fixed date.
- Fixed system values, for example a fixed session id.
- Typed text, when the skill takes typed text.

For each function that needs to have a test written for it:
- Read the function body before you think of what to test, so you can test for an expected value.
- Test one behavior only per test function.
- Write many small tests, do not write one large test.
- Write one plain-language comment for each step in the test body.
- Call the real function being tested in the test body.
- Assert on a real value that the function returns or writes.
- Assert on boundary value inputs and edge-case inputs to ensure expected behavior.
- Do not assert on prompt wording or message wording.
- Assert on the computed values in the body, not on the fixed sentences of the body.
- Name each test \`test_<behavior>\`.

How to check that the printed commands match the \`allowed-tools\` entries, as \`assertPrintedCommandsMatchTheAllowedTools\` does in \`${handoffFolder}/SkillBodyEmitter.test.ts\`:

This code goes in the test file. It collects each bun command of the \`allowed-tools\` entries of SKILL.md. The test then checks that the printed body holds each command.

\`\`\`ts
const pluginRoot = join(realpathSync(mkdtempSync(join(tmpdir(), "plugin test "))), "plugin copy");
const skillFolder = join(pluginRoot, ${copyFolderParts});
mkdirSync(skillFolder, { recursive: true });
cpSync(${JSON.stringify(targetScript)}, join(skillFolder, "SkillBodyEmitter.ts"));
// Copy each other file that the script reads in the same way.
const result = spawnSync(process.execPath, [join(skillFolder, "SkillBodyEmitter.ts")], { cwd: pluginRoot, encoding: "utf8" });
assert.equal(result.status, 0, result.stderr);
const skillText = readFileSync(${JSON.stringify(skillFile)}, "utf8");
const commands: string[] = [];
for (const match of skillText.matchAll(/Bash\\((bun "[^"]+") \\*\\)/g)) {
    const isEmitter = match[1]!.includes("SkillBodyEmitter");
    if (!isEmitter)
        commands.push(match[1]!);
}
\`\`\`
${replaceSentence}
Then assert the number of entries. Then assert that the printed body holds each command.

## Script rules

- Compute a value for each !\`command\` and each \`\${...}\` of the old skill. Keep the old fallbacks, for example \`|| pwd\`.
- A \`\${NAME}\` that is only part of a shell example is not a system value. Keep it as text.
- The script gets system values, for example the session id, as arguments.
- The script finds its own folder with \`import.meta.dirname\`.
- Move each old \`\`\`\` \`\`\`! \`\`\`\` block and each shell command of many lines into the script. Keep the same behavior.
- Keep the old steps in the script as a block of comment lines.
- Print each path in the same unresolved shape as the \`allowed-tools\` pattern. For example, keep \`/../../\` in the path.
- Keep helper files and workflow files where they are. Print their full paths.
- Use only Node modules, unless the old skill needs more.
- When the script does not need the typed text and the prose names \`$ARGUMENTS\` or \`$0\`, write "the text after ARGUMENTS" or "its first word". For \`$1\`, write "its second word": the count starts at \`$0\`. Claude Code adds the text after the body. Also say what to do when the text is absent.
- When the block uses the heredoc, Claude Code does not add the text after the body. The script reads the typed text with \`readFileSync(0, "utf8")\` and trims it. The script prints the typed text where the body needs it.
- When the script needs one word (\`$N\` or \`$ARGUMENTS[N]\`), split the typed text as Claude Code does. A part in quotes is one word. A backslash keeps a space inside a word. \`$0\` is the first word. Say in the body what to do when the word is absent.
- When the typed text is empty, the script gets one empty line. Say in the body what to do then.

## New SKILL.md

Keep the frontmatter. Add only one \`allowed-tools\` entry, for the block. Do not allow more commands. When there is no \`allowed-tools\` line, add the line with only this entry. Then tell the user which commands still ask for permission.

The body is only this block. When the script needs a system value, for example the session id, put the value as an argument before \`<<\`, as \`${handoffFolder}/SKILL.md\` does.

\`\`\`\`ts
\`\`\`!
bun "${blockScriptPath}" <<'HEREDOC'
$ARGUMENTS
HEREDOC
\`\`\`
\`\`\`\`

The entry is \`Bash(bun "${blockScriptPath}" *)\`. The entry also matches the command with the heredoc.

- Put system values before \`<<\`.
- The quotes around the end word keep quotes, \`$\` and backticks in the typed text unchanged.
- Claude Code still replaces names such as \`\${CLAUDE_SESSION_ID}\` in the typed text.
- The typed text must not hold the end word on its own line. The heredoc ends there, and the shell reads the next lines as commands.
- Known limit: three backticks in the typed text end the block early.
`);
    return { stopBody: "", instructionsPath, backupPath, newBodyPath };
}

if (import.meta.main) {
    const instructions = generateInstructionsFile(readFileSync(0, "utf8"), process.cwd(), `${homedir()}/.claude/plugins/cache`);
    let output = instructions.stopBody;
    const isStopped = output !== "";
    if (!isStopped) {
        const instructionsPath = instructions.instructionsPath;
        // const removeCommand = `rm ${wrapInQuotes(instructionsPath)} ${wrapInQuotes(instructions.backupPath)}`;
        // -f: the new body file does not exist when the work stopped before step 5.
        const removeCommand = `rm -f ${wrapInQuotes(instructionsPath)} ${wrapInQuotes(instructions.backupPath)} ${wrapInQuotes(instructions.newBodyPath)}`;
        const chatLog = findChatLog(process.argv[2]!);
        const hasChatLog = chatLog !== "";
        // With no known model, use the helper note, as the parent-edit hook does.
        let isFableOrOpus = true;
        if (hasChatLog)
            isFableOrOpus = isBlockedParentModel(chatLog);
        // Old sentences: "Once approved, remove ..." and "When the work is done, remove ...". They broke the user's diff command.
        if (isFableOrOpus)
            output = `Tell a helper agent to read and follow \`${instructionsPath}\`. You review the work after. Only after the user has looked at the differences and approved, remove the instructions file, the backup file and the new body file: \`${removeCommand}\`\n`;
        else
            output = `Read and follow \`${instructionsPath}\`. Only after the user has looked at the differences and approved, remove the instructions file, the backup file and the new body file: \`${removeCommand}\`\n`;
    }
    process.stdout.write(output);
}
