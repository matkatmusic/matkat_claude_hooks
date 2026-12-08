#!/usr/bin/env bun
// Writes the steps file and a SKILL.md backup. Use: bun skillBodyEmitter.ts <session id>, path on stdin.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { isBlockedParentModel } from "../../block-parent-edits/blockParentEdits.ts";
import { findStopReason } from "./checkTargetSkill.ts";
import { buildScriptRulesText } from "./scriptRulesText.ts";
import { buildStepsText } from "./stepsText.ts";
import { addGitignoreLine, findPluginFolder, readGitTop } from "./targetFolders.ts";
import { buildTestRulesText } from "./testRulesText.ts";

// The shell does not see the typed text, so the outer quote marks and `~/` are handled here.
function readTypedPath(typedText: string): string {
    const unquotedPath = typedText.trim().replace(/^(["'])(.*)\1$/, "$2");
    return unquotedPath.replace(/^~\//, `${homedir()}/`);
}

function wrapInQuotes(shellWord: string): string {
    return `'${shellWord.replaceAll("'", "'\\''")}'`;
}

// Old SKILL.md body, disabled on 2026-12-07. The live text is in buildSkillBody.

// Old step 8, remove the backup file, disabled on 2026-12-07. The notes in main do it now.

// Old steps 3 to 5 and 7, disabled on 2026-12-07 after the user's review.

export interface Instructions {
    stopBody: string;
    instructionsPath: string;
    backupPath: string;
    newBodyPath: string;
}

interface BlockParts {
    blockScriptPath: string;
    copyFolderParts: string;
    replaceSentence: string;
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

function getHandoffFolder(): string {
    return resolve(import.meta.dirname, "../handoff-state");
}

function buildStoppedInstructions(stopReason: string): Instructions {
    const stopBody = `# Convert a skill to the SkillBodyEmitter format

Stop. ${stopReason}
Tell the user why. Change nothing.
`;
    return { stopBody, instructionsPath: "", backupPath: "", newBodyPath: "" };
}

function buildStartCommand(gitTop: string, sessionName: string, pluginFolder: string): string {
    let startCommand = `tmux new-session -d -s ${sessionName} -x 200 -y 2000 -c ${wrapInQuotes(gitTop)} claude --permission-mode default --name ${sessionName}`;
    const isPluginSkill = pluginFolder !== "";
    if (isPluginSkill)
        startCommand += ` --plugin-dir ${wrapInQuotes(pluginFolder)}`;
    return startCommand;
}

function buildBlockParts(skillFolder: string, skillName: string, pluginFolder: string): BlockParts {
    const isPluginSkill = pluginFolder !== "";
    if (isPluginSkill) {
        const folderInPlugin = relative(pluginFolder, skillFolder);
        const blockScriptPath = `\${CLAUDE_PLUGIN_ROOT}/${join(folderInPlugin, "skillBodyEmitter.ts")}`;
        return { blockScriptPath, copyFolderParts: JSON.stringify(folderInPlugin), replaceSentence: "Then put the plugin root of the copy in place of `${CLAUDE_PLUGIN_ROOT}`." };
    }
    return { blockScriptPath: "${CLAUDE_SKILL_DIR}/skillBodyEmitter.ts", copyFolderParts: `"skills", ${JSON.stringify(skillName)}`, replaceSentence: "Then put the skill folder of the copy in place of `${CLAUDE_SKILL_DIR}`." };
}

function buildStepsInputs(skillFolder: string, gitTop: string, backupPath: string, newBodyPath: string, pluginFolder: string): Parameters<typeof buildStepsText>[0] {
    const skillName = basename(skillFolder);
    const skillFile = `${skillFolder}/SKILL.md`;
    const sessionName = `skill-test-${skillName.replace(/[^A-Za-z0-9_-]/g, "-")}`;
    const exampleFolder = `${import.meta.dirname}/example`;
    const handoffFolder = getHandoffFolder();
    const targetScript = `${skillFolder}/skillBodyEmitter.ts`;
    const restoreCommand = `cp ${wrapInQuotes(backupPath)} ${wrapInQuotes(skillFile)}`;
    const diffCommand = `git diff --no-index ${wrapInQuotes(backupPath)} ${wrapInQuotes(newBodyPath)}`;
    const searchCommand = `rg -n --hidden -g '!.git' -F -e ${wrapInQuotes(skillName)} ${wrapInQuotes(gitTop)}`;
    const startCommand = buildStartCommand(gitTop, sessionName, pluginFolder);
    return { exampleFolder, handoffFolder, skillFolder, skillFile, targetScript, backupPath, newBodyPath, searchCommand, diffCommand, startCommand, restoreCommand, sessionName };
}

function buildInstructionsText(skillFolder: string, gitTop: string, backupPath: string, newBodyPath: string): string {
    const skillName = basename(skillFolder);
    const handoffFolder = getHandoffFolder();
    const pluginFolder = findPluginFolder(skillFolder);
    const blockParts = buildBlockParts(skillFolder, skillName, pluginFolder);
    const stepsText = buildStepsText(buildStepsInputs(skillFolder, gitTop, backupPath, newBodyPath, pluginFolder));
    const testRulesText = buildTestRulesText({ handoffFolder, targetScript: `${skillFolder}/skillBodyEmitter.ts`, skillFile: `${skillFolder}/SKILL.md`, copyFolderParts: blockParts.copyFolderParts, replaceSentence: blockParts.replaceSentence });
    const scriptRulesText = buildScriptRulesText(blockParts.blockScriptPath, handoffFolder);
    return stepsText + testRulesText + scriptRulesText;
}

function writeInstructionsFile(skillFolder: string): Instructions {
    const skillName = basename(skillFolder);
    const gitTop = readGitTop(skillFolder);
    const backupFolder = `${gitTop}/.claude_hooks/skill-body-emitter`;
    const backupPath = `${backupFolder}/${skillName}-SKILL.md`;
    addGitignoreLine(gitTop);
    mkdirSync(backupFolder, { recursive: true });
    copyFileSync(`${skillFolder}/SKILL.md`, backupPath);
    const newBodyPath = `${backupFolder}/${skillName}-new-body.md`;
    const instructionsPath = `${backupFolder}/${skillName}-instructions.md`;
    writeFileSync(instructionsPath, buildInstructionsText(skillFolder, gitTop, backupPath, newBodyPath));
    return { stopBody: "", instructionsPath, backupPath, newBodyPath };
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
    if (isStopped)
        return buildStoppedInstructions(stopReason);
    return writeInstructionsFile(skillFolder);
}

function buildRunNote(instructions: Instructions, sessionId: string): string {
    const instructionsPath = instructions.instructionsPath;
    // -f: the new body file does not exist when the work stopped before step 5.
    const removeCommand = `rm -f ${wrapInQuotes(instructionsPath)} ${wrapInQuotes(instructions.backupPath)} ${wrapInQuotes(instructions.newBodyPath)}`;
    const chatLog = findChatLog(sessionId);
    const hasChatLog = chatLog !== "";
    // With no known model, use the helper note, as the parent-edit hook does.
    let isFableOrOpus = true;
    if (hasChatLog)
        isFableOrOpus = isBlockedParentModel(chatLog);
    // Old sentences with "remove" before approval broke the user's diff command.
    if (isFableOrOpus)
        return `Tell a helper agent to read and follow \`${instructionsPath}\`. You review the work after. Only after the user has looked at the differences and approved, remove the instructions file, the backup file and the new body file: \`${removeCommand}\`\n`;
    return `Read and follow \`${instructionsPath}\`. Only after the user has looked at the differences and approved, remove the instructions file, the backup file and the new body file: \`${removeCommand}\`\n`;
}

function main(): void {
    const instructions = generateInstructionsFile(readFileSync(0, "utf8"), process.cwd(), `${homedir()}/.claude/plugins/cache`);
    const isStopped = instructions.stopBody !== "";
    if (isStopped) {
        process.stdout.write(instructions.stopBody);
        return;
    }
    process.stdout.write(buildRunNote(instructions, process.argv[2]!));
}

if (import.meta.main) {
    main();
}
