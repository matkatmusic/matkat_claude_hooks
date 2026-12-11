// test-helpers
import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createFolder, getEmitterPath, getTemplatePath } from "./skillBodyEmitterTestHelpers.ts";

// A copy of the plugin parts in a folder with a space, run as Claude Code runs it.
export function createPluginCopy(): string {
    const pluginRoot = join(createFolder(), "plugin copy");
    mkdirSync(join(pluginRoot, "skills", "handoff-state"), { recursive: true });
    mkdirSync(join(pluginRoot, "shared"));
    cpSync(getEmitterPath(), join(pluginRoot, "skills", "handoff-state", "skillBodyEmitter.ts"));
    cpSync(getTemplatePath(), join(pluginRoot, "shared", "idle-state-template.json"));
    return pluginRoot;
}

export function readAllowedScriptCommands(skillFolder: string): string[] {
    const skillText = readFileSync(join(import.meta.dirname, "SKILL.md"), "utf8");
    const commands: string[] = [];
    for (const match of skillText.matchAll(/Bash\((bun "[^"]+") \*\)/g)) {
        const isEmitter = match[1]!.includes("skillBodyEmitter");
        if (!isEmitter)
            commands.push(match[1]!.replace("${CLAUDE_SKILL_DIR}", skillFolder));
    }
    return commands;
}
