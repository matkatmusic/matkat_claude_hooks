// The checks that stop the conversion of a target skill.
import { existsSync, readFileSync, realpathSync } from "node:fs";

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

function isSkillConverted(skillFile: string): boolean {
    for (const shellPart of listShellParts(readFileSync(skillFile, "utf8"))) {
        const runsEmitter = shellPart.includes("skillBodyEmitter.ts");
        if (runsEmitter)
            return true;
    }
    return false;
}

function findMissingReason(typedPath: string, skillFolder: string, skillFile: string): string {
    const hasTypedPath = typedPath !== "";
    if (!hasTypedPath)
        return "No skill path is given.";
    const hasSkillFolder = existsSync(skillFolder);
    if (!hasSkillFolder)
        return `The path does not exist: \`${skillFolder}\``;
    const hasSkillFile = existsSync(skillFile);
    if (!hasSkillFile)
        return `The folder has no \`SKILL.md\`: \`${skillFolder}\``;
    return "";
}

function findUnsafeReason(skillFolder: string, skillFile: string, pluginCacheRoot: string): string {
    const isCachedSkill = isInPluginCache(skillFolder, pluginCacheRoot);
    if (isCachedSkill)
        return `The skill is in the plugin cache. An update overwrites the skill: \`${skillFolder}\``;
    const isConverted = isSkillConverted(skillFile);
    if (isConverted)
        return `\`${skillFile}\` already runs \`skillBodyEmitter.ts\` in a block. The skill is already in this format.`;
    const hasScript = existsSync(`${skillFolder}/skillBodyEmitter.ts`);
    if (hasScript)
        return `A file \`${skillFolder}/skillBodyEmitter.ts\` exists, but \`${skillFile}\` does not run it. Do not overwrite the file.`;
    return "";
}

// An empty reason means that each check passed.
export function findStopReason(typedPath: string, isForced: boolean, skillFolder: string, pluginCacheRoot: string): string {
    const skillFile = `${skillFolder}/SKILL.md`;
    const missingReason = findMissingReason(typedPath, skillFolder, skillFile);
    if (missingReason !== "")
        return missingReason;
    const unsafeReason = findUnsafeReason(skillFolder, skillFile, pluginCacheRoot);
    if (unsafeReason !== "")
        return unsafeReason;
    // --force passes only the check below.
    if (isForced)
        return "";
    return findNothingToComputeReason(skillFolder, skillFile);
}

function findNothingToComputeReason(skillFolder: string, skillFile: string): string {
    const skillBodyText = readFileSync(skillFile, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
    const hasShellPart = listShellParts(skillBodyText).length > 0;
    const hasValueName = skillBodyText.includes("${");
    const hasValueToCompute = hasShellPart || hasValueName;
    if (!hasValueToCompute)
        return `Nothing to compute: \`${skillFile}\` has no !\`command\`, no \`\${...}\` and no \`\`\`\` \`\`\`! \`\`\`\` block. To convert the skill anyway, the user types \`/skill-body-emitter ${skillFolder} --force\`.`;
    return "";
}
