import { getReplyChecks } from '../mod/hooks/replyChecks';
import type { FlaggedCheck } from '../mod/hooks/nudgeFile';
import { findNudgeDetails, isNewFormatNudge, type ReadCall } from './nudgeDetails';

type ReplyCheck = ReturnType<typeof getReplyChecks>[number];

function getTaskNumberPattern(): RegExp {
    return /#\d+/;
}

export type CheckState = 'fired' | 'fired (details not read)' | 'quiet' | 'quiet (maybe task-list skip)' | 'not checked';
export interface CheckRow { question: string; state: CheckState; phrase: string }

export interface Turn {
    promptText: string;
    isNudge: boolean;
    nudgeText: string;
    flagged: FlaggedCheck[] | undefined;
    isDetailsUnread: boolean;
    replyUuid: string;
    replyMessageId: string;
    replyText: string;
}

function findCheckedTurn(turns: Turn[], nudgeIndex: number): Turn {
    for (let j = nudgeIndex - 1; j >= 0; j--) {
        const hasReply = turns[j].replyText !== '';
        if (hasReply)
            return turns[j];
    }
    throw new Error(`nudge has no reply before it: ${turns[nudgeIndex].promptText}`);
}

function findEndTurnIndex(turns: Turn[], nudgeIndex: number): number {
    for (let k = nudgeIndex + 1; k < turns.length; k++) {
        if (turns[k].isNudge)
            return k;
    }
    return turns.length;
}

export function applyNudges(turns: Turn[], reads: ReadCall[]) {
    for (const [i, turn] of turns.entries()) {
        if (!turn.isNudge)
            continue;
        const checkedTurn = findCheckedTurn(turns, i);
        checkedTurn.nudgeText = turn.promptText;
        const isNewFormat = isNewFormatNudge(turn.promptText);
        if (!isNewFormat)
            continue;
        const endTurnIndex = findEndTurnIndex(turns, i);
        checkedTurn.flagged = findNudgeDetails(reads, turn.promptText, i, endTurnIndex);
        checkedTurn.isDetailsUnread = checkedTurn.flagged === undefined;
    }
}

function findFlaggedProof(flagged: FlaggedCheck[] | undefined, did: ReplyCheck['did']): string | undefined {
    const items = flagged ?? [];
    for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].did === did)
            return items[i].proof;
    }
    return undefined;
}

function buildCheckRow(turn: Turn, check: ReplyCheck, hasTaskNumber: boolean): CheckRow {
    const flaggedProof = findFlaggedProof(turn.flagged, check.did);
    const isFiredByDetails = flaggedProof !== undefined;
    const isMaybeSkipped = check.skipsListedTasks === true && hasTaskNumber;
    let state: CheckState = 'quiet';
    if (isMaybeSkipped)
        state = 'quiet (maybe task-list skip)';
    if (turn.isDetailsUnread)
        state = 'fired (details not read)';
    if (isFiredByDetails)
        state = 'fired';
    if (turn.isNudge)
        state = 'not checked';
    return { question: check.question, state, phrase: flaggedProof ?? '' };
}

export function buildChecks(turn: Turn): CheckRow[] {
    const hasTaskNumber = getTaskNumberPattern().test(turn.replyText);
    const checks: CheckRow[] = [];
    for (const check of getReplyChecks())
        checks.push(buildCheckRow(turn, check, hasTaskNumber));
    return checks;
}
