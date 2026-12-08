// applyQuota: block until one flagged comment is fixed per session, then stay silent except for new offenders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyQuota } from "./reflowQuota.ts";

function getSession(): string {
    return "test-session";
}

function buildLongComment(label: string): string {
    const words: string[] = [];
    for (let wordNumber = 0; wordNumber < 22; wordNumber++) {
        words.push(`word${wordNumber}`);
    }
    return `// ${label} ${words.join(" ")}`;
}

function createQuotaFixture() {
    const dir = mkdtempSync(join(tmpdir(), "reflow-quota-"));
    const filePath = join(dir, "target.ts");
    return { quotaDir: join(dir, "state"), filePath };
}

function readQuotaState(quotaDir: string) {
    return JSON.parse(readFileSync(join(quotaDir, `${getSession()}.json`), "utf8"));
}

function assertFirstSightingBlocksAndStoresBaseline(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    // The file has two over-cap comments on lines 1 and 3.
    writeFileSync(filePath, [buildLongComment("alpha"), "const x = 1;", buildLongComment("beta")].join("\n"));
    // First sighting: both lines block and both texts become the baseline.
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [1, 3] }], quotaDir);
    assert.deepEqual(blocking, [{ path: filePath, lines: [1, 3] }]);
    assert.deepEqual(readQuotaState(quotaDir)[filePath], {
        baseline: [buildLongComment("alpha"), buildLongComment("beta")],
        satisfied: false,
    });
}

function assertRepeatSightingWithNothingFixedBlocksAgain(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    // Nothing changed on disk, so the same lines block again.
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    assert.deepEqual(blocking, [{ path: filePath, lines: [1, 2] }]);
    assert.equal(readQuotaState(quotaDir)[filePath].satisfied, false);
}

function assertFixingOneBaselineCommentSatisfiesQuota(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    // The alpha comment was rewritten under the cap, so only beta is still over-cap.
    writeFileSync(filePath, ["// alpha, now short", buildLongComment("beta")].join("\n"));
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [2] }], quotaDir);
    assert.deepEqual(blocking, []);
    assert.equal(readQuotaState(quotaDir)[filePath].satisfied, true);
}

function assertSatisfiedFileWithRemainingBaselineStaysSilent(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    writeFileSync(filePath, ["// alpha, now short", buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [2] }], quotaDir);
    // beta is still over-cap on a later sighting, but the quota was already met.
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [2] }], quotaDir);
    assert.deepEqual(blocking, []);
}

function assertNewOverCapCommentAfterSatisfactionBlocksAlone(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    writeFileSync(filePath, ["// alpha, now short", buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [2] }], quotaDir);
    // A brand-new verbose comment appears on line 3; only it blocks, not the baseline beta.
    writeFileSync(filePath, ["// alpha, now short", buildLongComment("beta"), buildLongComment("gamma")].join("\n"));
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [2, 3] }], quotaDir);
    assert.deepEqual(blocking, [{ path: filePath, lines: [3] }]);
}

function assertLineShiftsAloneAreNotCountedAsFixes(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    // Code inserted above shifts both comments down; their texts are unchanged.
    writeFileSync(filePath, ["const a = 1;", buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [2, 3] }], quotaDir);
    assert.deepEqual(blocking, [{ path: filePath, lines: [2, 3] }]);
    assert.equal(readQuotaState(quotaDir)[filePath].satisfied, false);
}

function assertRewordedOverCapCommentSatisfiesQuotaButKeepsBlocking(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    // alpha reworded yet still over-cap: old text gone (quota met), new text is a fresh offender.
    writeFileSync(filePath, [buildLongComment("alpha-reworded"), buildLongComment("beta")].join("\n"));
    const blocking = applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    assert.deepEqual(blocking, [{ path: filePath, lines: [1] }]);
    assert.equal(readQuotaState(quotaDir)[filePath].satisfied, true);
}

function assertBaselineIsNeverMutatedAfterCreation(): void {
    const { quotaDir, filePath } = createQuotaFixture();
    writeFileSync(filePath, [buildLongComment("alpha"), buildLongComment("beta")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [1, 2] }], quotaDir);
    writeFileSync(filePath, ["// alpha, now short", buildLongComment("beta"), buildLongComment("gamma")].join("\n"));
    applyQuota(getSession(), [{ path: filePath, lines: [2, 3] }], quotaDir);
    // gamma must not have been absorbed into the baseline as existing debt.
    assert.deepEqual(readQuotaState(quotaDir)[filePath].baseline, [buildLongComment("alpha"), buildLongComment("beta")]);
}

test("first sighting blocks, lists all over-cap lines, and stores the baseline", assertFirstSightingBlocksAndStoresBaseline);

test("a repeat sighting with nothing fixed blocks again", assertRepeatSightingWithNothingFixedBlocksAgain);

test("fixing one baseline comment satisfies the quota and silences the file", assertFixingOneBaselineCommentSatisfiesQuota);

test("a satisfied file with remaining baseline comments stays silent", assertSatisfiedFileWithRemainingBaselineStaysSilent);

test("a new over-cap comment after satisfaction blocks alone", assertNewOverCapCommentAfterSatisfactionBlocksAlone);

// weak test (2): empty file list always returns [], so it still passes if the quota logic is removed

test("line shifts alone are not counted as fixes", assertLineShiftsAloneAreNotCountedAsFixes);

test("replacing a baseline comment with a reworded over-cap one satisfies the quota but keeps blocking the new text", assertRewordedOverCapCommentSatisfiesQuotaButKeepsBlocking);

test("the baseline is never mutated after creation", assertBaselineIsNeverMutatedAfterCreation);
