#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { mergeSameMeaningItems, writeTypesafeLog, type TypesafeLog } from "./typesafeFilters.ts";
import { buildFakeClient, buildItems, getNoDecision, readItemTexts } from "./typesafeFiltersTestHelpers.ts";

test("merge drops the older item on yes and keeps both on unclear", async () => {
    const choicesByPair: Record<string, string> = { pair_0_1: "yes", pair_1_2: "unclear" };
    function getDecisionForPair(name: string) {
        return { choice: choicesByPair[name] ?? "no", probability: 0.9 };
    }
    const { client, requests } = buildFakeClient(getDecisionForPair);
    const kept = await mergeSameMeaningItems(client, buildItems("a", "b", "c"), "actions", []);
    assert.deepEqual(readItemTexts(kept), ["b", "c"]);
    assert.equal(kept[0].file, "2026-10-15-0900-aaaaaaaa");
    assert.equal(kept[0].sessionId, "s");
    assert.equal(requests.length, 1);
    assert.deepEqual(Object.keys(requests[0].questions), ["pair_0_1", "pair_0_2", "pair_1_2"]);
    assert.match(requests[0].questions.pair_0_2.instructions, /items\[0\]\.text.*items\[2\]\.text/);
});

test("merge sends at most 100 questions per request", async () => {
    const { client, requests } = buildFakeClient(getNoDecision);
    const texts: string[] = [];
    for (let index = 0; index < 15; index++)
        texts.push(`item ${index}`);
    const kept = await mergeSameMeaningItems(client, buildItems(...texts), "rules", []);
    assert.equal(kept.length, 15);
    assert.equal(requests.length, 2);
    assert.equal(Object.keys(requests[0].questions).length, 100);
    assert.equal(Object.keys(requests[1].questions).length, 5);
});

test("merge skips pairs that differ only by a Task prefix", async () => {
    const { client, requests } = buildFakeClient(getNoDecision);
    const kept = await mergeSameMeaningItems(client, buildItems("Task #1: x", "#1: x"), "actions", []);
    assert.equal(requests.length, 0);
    assert.deepEqual(readItemTexts(kept), ["#1: x"]);
});

test("merge sends nothing for one item", async () => {
    const { client, requests } = buildFakeClient(getNoDecision);
    const kept = await mergeSameMeaningItems(client, buildItems("only"), "rules", []);
    assert.equal(kept.length, 1);
    assert.equal(requests.length, 0);
});

test("the log file holds item text and answers", async () => {
    const root = mkdtempSync(`${tmpdir()}/catch-up-log-`);
    mkdirSync(`${root}/.idleState`);
    const log: TypesafeLog = [];
    const { client } = buildFakeClient(getNoDecision);
    await mergeSameMeaningItems(client, buildItems("a", "b"), "actions", log);
    writeTypesafeLog(root, log, new Date(2026, 9, 22, 9, 5));
    const names = readdirSync(`${root}/.idleState/archive`);
    assert.deepEqual(names, ["2026-10-22-0905-typesafe.json"]);
    const written = JSON.parse(readFileSync(`${root}/.idleState/archive/${names[0]}`, "utf8"));
    assert.equal(written[0].step, "merge:actions");
    assert.deepEqual(written[0].itemTexts, ["a", "b"]);
    assert.equal(written[0].answers.pair_0_1.choice, "no");
    assert.equal(written[0].answers.pair_0_1.confidence, 0.9);
});
