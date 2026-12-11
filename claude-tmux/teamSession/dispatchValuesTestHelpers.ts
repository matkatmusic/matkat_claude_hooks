// test-helpers
import { readFileSync } from "node:fs";

export function getTeamValues(): Record<string, string | string[]> {
    const dispatchSettings = JSON.parse(readFileSync(`${import.meta.dirname}/../../dispatcher/dispatch.json`, "utf8"));
    return dispatchSettings.values["claude-tmux-team"];
}

export function getRoleModels(): Record<string, string> {
    return { "Read-Find-orchestrator": "sonnet", "Planner": "sonnet", "PlanReviewer": "opus", "PlanAuditor": "opus", "Build-orchestrator": "opus" };
}

export function joinTeamValue(valueKey: string): string {
    const teamValues = getTeamValues();
    return [teamValues[valueKey]].flat().join("\n");
}
