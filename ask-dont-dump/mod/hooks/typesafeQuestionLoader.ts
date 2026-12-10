import type { EngineInterface } from 'claude-code';
import { validateBacktickedKeys } from './typesafeSpellcheck';

interface QuestionConfig { enabled: unknown; activationThreshold: unknown; flagChoices?: unknown; did: unknown; do: unknown; expectedInputs?: unknown }
export interface QuestionBody { type: unknown; instructions?: unknown; criteria?: unknown; [field: string]: unknown }
export interface QuestionEntry { config: QuestionConfig; question: QuestionBody }
export interface EnabledQuestion { activationThreshold: number; flagChoices: string[]; did: string; do: string; type: 'noul' | 'choice' }

function buildQuestionsFilePath($: EngineInterface, questionsPath: string): string {
    const isAbsolutePath = questionsPath.startsWith('/');
    if (isAbsolutePath)
        return questionsPath;
    return `${$.plugin.root}/${questionsPath}`;
}

function validateQuestionFields(name: string, config: QuestionConfig): void {
    const hasThreshold = typeof config.activationThreshold === 'number';
    if (!hasThreshold)
        throw new Error(`ask-dont-dump: TypeSafe question ${name} has no numeric activationThreshold`);
    const hasDid = typeof config.did === 'string';
    const hasDo = typeof config.do === 'string';
    const hasDidAndDo = hasDid && hasDo;
    if (!hasDidAndDo)
        throw new Error(`ask-dont-dump: TypeSafe question ${name} needs a did and a do string`);
}

function validateEnabledQuestion(name: string, entry: QuestionEntry): EnabledQuestion {
    const { config, question } = entry;
    validateQuestionFields(name, config);
    const isNoul = question.type === 'noul';
    const isChoice = question.type === 'choice';
    const isKnownType = isNoul || isChoice;
    if (!isKnownType)
        throw new Error(`ask-dont-dump: TypeSafe question ${name} has type ${String(question.type)}, not noul or choice`);
    const hasFlagChoices = Array.isArray(config.flagChoices);
    const isMissingFlagChoices = isChoice && !hasFlagChoices;
    if (isMissingFlagChoices)
        throw new Error(`ask-dont-dump: TypeSafe choice question ${name} needs a flagChoices array`);
    const flagChoices = isChoice ? (config.flagChoices as string[]) : [];
    return { activationThreshold: config.activationThreshold as number, flagChoices, did: config.did as string, do: config.do as string, type: question.type as 'noul' | 'choice' };
}

function validateEntryParts(name: string, entry: Partial<QuestionEntry>): void {
    const hasConfig = typeof entry.config === 'object' && entry.config !== null;
    if (!hasConfig)
        throw new Error(`ask-dont-dump: TypeSafe question ${name} has no config object`);
    const hasQuestion = typeof entry.question === 'object' && entry.question !== null;
    if (!hasQuestion)
        throw new Error(`ask-dont-dump: TypeSafe question ${name} has no question object`);
}

export async function readEnabledQuestions($: EngineInterface, questionsPath: string): Promise<Record<string, QuestionEntry>> {
    const entries: Record<string, QuestionEntry> = JSON.parse(await $.fs.read(buildQuestionsFilePath($, questionsPath)));
    const enabledEntries: Record<string, QuestionEntry> = {};
    for (const [name, entry] of Object.entries(entries)) {
        validateEntryParts(name, entry);
        const isEnabledBoolean = typeof entry.config.enabled === 'boolean';
        if (!isEnabledBoolean)
            throw new Error(`ask-dont-dump: TypeSafe question ${name} needs enabled to be true or false`);
        if (entry.config.enabled)
            enabledEntries[name] = entry;
    }
    return enabledEntries;
}

export function validateEnabledQuestions(enabledEntries: Record<string, QuestionEntry>): Record<string, EnabledQuestion> {
    const checks: Record<string, EnabledQuestion> = {};
    for (const [name, entry] of Object.entries(enabledEntries)) {
        checks[name] = validateEnabledQuestion(name, entry);
        validateBacktickedKeys(name, entry.config.expectedInputs, entry.question);
    }
    return checks;
}
