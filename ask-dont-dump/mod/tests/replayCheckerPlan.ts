import type { ReplayContext, Sample } from "./replayCheckerPass.ts";

export interface RunPlan {
    versionsToRun: string[];
    samplesToRun: Sample[];
    runsPerSample: number;
    isSingleRun: boolean;
}

function getUsageText(): string {
    return "usage: bun replayChecker.ts [<OLD|NEW> <sample-id>]";
}

function findSampleById(samples: Sample[], sampleId: string): Sample {
    const validIds: string[] = [];
    let pickedSample = samples[0];
    let foundSample = false;
    for (const s of samples) {
        validIds.push(s.id);
        if (s.id === sampleId) {
            pickedSample = s;
            foundSample = true;
        }
    }
    if (!foundSample)
        throw new Error(`unknown sample id "${sampleId}". valid sample ids: ${validIds.join(", ")}. ${getUsageText()}`);
    return pickedSample;
}

function buildSingleRunPlan(context: ReplayContext, samples: Sample[], version: string, sampleId: string): RunPlan {
    const validVersions = Object.keys(context.prompts);
    const isKnownVersion = validVersions.includes(version);
    if (!isKnownVersion)
        throw new Error(`unknown version "${version}". valid versions: ${validVersions.join(", ")}. ${getUsageText()}`);
    const pickedSample = findSampleById(samples, sampleId);
    return { versionsToRun: [version], samplesToRun: [pickedSample], runsPerSample: 1, isSingleRun: true };
}

export function buildRunPlan(context: ReplayContext, samples: Sample[], args: string[]): RunPlan {
    const hasWrongArgCount = args.length !== 0 && args.length !== 2;
    if (hasWrongArgCount)
        throw new Error(`expected 0 or 2 arguments, got ${args.length}. ${getUsageText()}`);
    const isSingleRun = args.length === 2;
    if (isSingleRun)
        return buildSingleRunPlan(context, samples, args[0], args[1]);
    return { versionsToRun: ["OLD", "NEW"], samplesToRun: samples, runsPerSample: 3, isSingleRun };
}
