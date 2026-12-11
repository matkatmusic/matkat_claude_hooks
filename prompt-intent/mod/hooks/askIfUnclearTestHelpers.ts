// test-helpers
export function getAskSentence() {
    return "if anything I'm asking for is unclear, use AskUserQuestion to gain clarity and alignment before starting to build my request.";
}

export function getAllOnWithDirectorDispatchText() {
    return '{ "debugLoggingEnabled": false, "enablements": { "bug-report": { "prompt.submit": true }, "feature-request": { "prompt.submit": true }, "change-request": { "prompt.submit": true }, "ask-if-unclear": { "prompt.submit": true } }, "values": { "claude-tmux-team": { "CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB": "Director" } } }';
}
