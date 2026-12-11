// test-helpers
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

export function getTeamValues(): Record<string, string | string[]> {
    const dispatchSettings = JSON.parse(readFileSync(`${import.meta.dirname}/../../dispatcher/dispatch.json`, "utf8"));
    return dispatchSettings.values["claude-tmux-team"];
}

export function joinValue(valueKey: string): string {
    const teamValues = getTeamValues();
    return [teamValues[valueKey]].flat().join("\n");
}

function getFieldsOfLeaderTexts(): Record<string, string[]> {
    return {
        DIRECTOR_START_PROMPT: ["leadScript", "jobTeamScript", "closeTeamScript", "maxTeams", "readFindHandle"],
        TEAMLEADER_PROMPT: ["maxRounds", "userQuestionRule"],
        TEAMLEADER_QUESTION_RULE_MODE_1: [],
        TEAMLEADER_QUESTION_RULE_MODE_2: ["directorHandle"],
    };
}

function getFieldsOfJobTexts(): Record<string, string[]> {
    return {
        READ_FIND_ORCHESTRATOR_PROMPT: [],
        PLANNER_PROMPT: [],
        PLANREVIEWER_PROMPT: [],
        PLANAUDITOR_PROMPT: [],
        BUILD_ORCHESTRATOR_PROMPT: [],
        JOB_HEADER: [],
        HANDLE_LIST_HEADER: [],
    };
}

function getFieldsOfSwapTexts(): Record<string, string[]> {
    return {
        HANDLE_LINE: ["chatName", "role"],
        WORKTREE_TEXT: ["worktreePath", "branch", "baseBranch"],
        TAKEOVER_PROMPT: ["oldHandle", "handoffPath", "closeScript", "job", "logPath"],
        LEAVING_NOTICE: ["newHandle"],
        REPLACED_NOTICE: ["oldHandle", "newHandle"],
    };
}

export function getFieldsOfAllTexts(): Record<string, string[]> {
    return { ...getFieldsOfLeaderTexts(), ...getFieldsOfJobTexts(), ...getFieldsOfSwapTexts() };
}

export function collectUnknownPlaceholders(fieldsOfText: Record<string, string[]>): string[] {
    const teamValues = getTeamValues();
    const unknownPlaceholders: string[] = [];
    for (const [valueKey, fields] of Object.entries(fieldsOfText)) {
        assert.notEqual(teamValues[`CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_${valueKey}`], undefined, valueKey);
        for (const placeholder of joinValue(`CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_${valueKey}`).matchAll(/\{(\w+)\}/g)) {
            const isKnownField = fields.includes(placeholder[1]);
            if (!isKnownField)
                unknownPlaceholders.push(`${valueKey} ${placeholder[1]}`);
        }
    }
    return unknownPlaceholders;
}
