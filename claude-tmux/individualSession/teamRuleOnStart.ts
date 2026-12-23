#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { buildSavedChatValuesPath, writeSavedChatValues } from "./singleChat.ts";
import { getHelperBaseName } from "./tmuxHelper.ts";
// SessionStart hook: tells a claude-tmux chat its team rule: supervisor of the team, or helper of the team.

export enum TeamRole {
    Main = "main",
    Helper = "helper",
}

export function getTeamRole(claudeTmuxName: string | undefined): { role: TeamRole; baseName: string } | undefined {
    if (claudeTmuxName === undefined)
        return undefined;
    const isHelperName = claudeTmuxName.endsWith(" helper");
    if (isHelperName)
        return { role: TeamRole.Helper, baseName: getHelperBaseName(claudeTmuxName, undefined) };
    return { role: TeamRole.Main, baseName: claudeTmuxName };
}

export function buildTeamRuleContext(claudeTmuxName: string | undefined, mainRule: string, helperRule: string): string | undefined {
    const teamRole = getTeamRole(claudeTmuxName);
    if (teamRole === undefined)
        return undefined;
    if (teamRole.role === TeamRole.Helper)
        return fillTemplate(helperRule, { baseName: teamRole.baseName });
    return fillTemplate(mainRule, { baseName: teamRole.baseName });
}

function main(): void {
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    const helperRuleKey = process.env.CLAUDE_TMUX_REPORTS === "off" ? "CLAUDE_HOOKS_CLAUDE_TMUX_RUN_HELPER_RULE" : "CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_TEAM_RULE";
    const teamRuleContext = buildTeamRuleContext(process.env.CLAUDE_TMUX_NAME, values["CLAUDE_HOOKS_CLAUDE_TMUX_MAIN_TEAM_RULE"], values[helperRuleKey]);
    if (teamRuleContext !== undefined) {
        const { session_id: sessionId } = JSON.parse(readFileSync(0, "utf8"));
        writeSavedChatValues(buildSavedChatValuesPath(getDispatcherDirectory(), sessionId), process.env);
        // The overseer of a run has no SendMessage and no ListAgents, which the main rule orders.
        const isRunOverseer = process.env.CLAUDE_TMUX_REPORTS === "off" && getTeamRole(process.env.CLAUDE_TMUX_NAME)?.role === TeamRole.Main;
        if (!isRunOverseer)
            console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: teamRuleContext } }));
    }
}

if (import.meta.main) {
    main();
}
