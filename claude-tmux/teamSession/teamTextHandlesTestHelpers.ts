// test-helpers
export function buildHandleValues() {
    return {
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS: "Planner,PlanAuditor",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB: "Director",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB: "TeamLeader",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE: '- @"{chatName}": {role}',
    };
}

export function buildReplacementModelValues() {
    return {
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_MODEL: "opus",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_PLANNER_MODEL: "haiku",
        CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_MODEL: "haiku",
    };
}
