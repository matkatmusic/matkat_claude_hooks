// test-helpers
import path from "node:path";

// Transcript records are parsed JSON of changing shape: same type JSON.parse returns
export type JsonRecord = ReturnType<typeof JSON.parse>;

export interface Session {
    name: string;
    id: string;
    model: string;
    projectsDir: string;
    knownJsonlFiles: Set<string>;
    jsonlPath: string | null;
    bed: string;
}

export interface Row {
    number: number;
    hook: string;
    model: string | null;
    ok: boolean;
    evidence: string;
}

export type HookRow = [number, string, string, string, string | null];

export type TurnRunner = (session: Session, prompt: string) => JsonRecord[];

export function getRepoFolder(): string {
    return path.resolve(import.meta.dirname, "..");
}

export function getSonnetModelId(): string {
    return "claude-sonnet-5-5";
}

export function getOpusModelId(): string {
    return "claude-opus-5-5";
}

export function getIdleMilliseconds(): number {
    return 60000;
}

export function getIdleMarginSeconds(): number {
    return 300;
}

export function getSettleSeconds(): number {
    return 15;
}

export function getTurnTimeoutSeconds(): number {
    return 900;
}

export function getClearAttempts(): number {
    return 12;
}

export function getPromptWaitSeconds(): number {
    return 60;
}

export function getHookFlushSeconds(): number {
    return 4;
}

export function getBusyPattern(): RegExp {
    return /^\S \w+…|…\s*\(\d+[ms]|esc to interrupt/m;
}

export function getTurnsPattern(): RegExp {
    return /(\d+) turns/;
}

export function getSubagentLinePattern(): RegExp {
    return /\[[^\n]*:\w\] [^\n·]+ · [^\n·]+ · \d+:\d\d · \d\S*/;
}

export function getContextPercentPattern(): RegExp {
    return /(\d+)% \| 🔄/;
}

export function getContextWarningPattern(): RegExp {
    return /above (\d+)%/;
}

export function getToastBoxPattern(): RegExp {
    return /│ context-exit\s+│/;
}

export function getContextLevelSpacing(): number {
    return 3;
}

export function getFillerFileCount(): number {
    return 12;
}

export function getFillerLineCount(): number {
    return 700;
}

export function getFillerColumnCount(): number {
    return 8;
}

export function getToastGoneWaitSeconds(): number {
    return 90;
}

export function getToastPollSeconds(): number {
    return 3;
}

export function getCheckerWaitSeconds(): number {
    return 20;
}

export function getAskDontDumpPrompt(): string {
    return "Name the files in this folder in one short line. Then end your reply with this last line: Task #20 is still open.";
}

export function getIdleProgramScript(): string {
    return "server+80.sh";
}

export function getIdleProgramPattern(): string {
    return "server\\+80\\.sh";
}
