import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeTemporaryFolder } from "./chatTestHelpers.ts";
import { addSendMessageAllowRuleToProjectSettings } from "./chatSwap.ts";

function test_addSendMessageAllowRuleToProjectSettings_creates_the_file_when_there_is_no_claude_folder() {
    // Scenario: a project with no .claude folder gets a settings file with the rule.  Step 1: make a project folder.
    const projectRoot = makeTemporaryFolder();
    // Step 2: add the rule.
    addSendMessageAllowRuleToProjectSettings(projectRoot);
    // Step 3: the settings file holds only the rule.
    const settings = JSON.parse(readFileSync(join(projectRoot, ".claude", "settings.json"), "utf8"));
    assert.deepEqual(settings, { permissions: { allow: ["SendMessage"] } });
}
test("test_addSendMessageAllowRuleToProjectSettings_creates_the_file_when_there_is_no_claude_folder", test_addSendMessageAllowRuleToProjectSettings_creates_the_file_when_there_is_no_claude_folder);

function test_addSendMessageAllowRuleToProjectSettings_keeps_other_keys_and_other_rules() {
    // Scenario: a settings file with other keys and rules gets the new rule and loses nothing.  Step 1: write the file.
    const projectRoot = makeTemporaryFolder();
    mkdirSync(join(projectRoot, ".claude"));
    const settingsPath = join(projectRoot, ".claude", "settings.json");
    writeFileSync(settingsPath, JSON.stringify({ env: { A: "1" }, permissions: { allow: ["Bash(ls)"], deny: ["Bash(rm)"] } }));
    // Step 2: add the rule.
    addSendMessageAllowRuleToProjectSettings(projectRoot);
    // Step 3: the new rule is last, and everything else is the same.
    const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
    assert.deepEqual(settings, { env: { A: "1" }, permissions: { allow: ["Bash(ls)", "SendMessage"], deny: ["Bash(rm)"] } });
}
test("test_addSendMessageAllowRuleToProjectSettings_keeps_other_keys_and_other_rules", test_addSendMessageAllowRuleToProjectSettings_keeps_other_keys_and_other_rules);

function test_addSendMessageAllowRuleToProjectSettings_adds_permissions_when_missing() {
    // Scenario: a settings file with no permissions key gets one with the rule.  Step 1: write a file with an env key.
    const projectRoot = makeTemporaryFolder();
    mkdirSync(join(projectRoot, ".claude"));
    const settingsPath = join(projectRoot, ".claude", "settings.json");
    writeFileSync(settingsPath, JSON.stringify({ env: { A: "1" } }));
    // Step 2: add the rule.
    addSendMessageAllowRuleToProjectSettings(projectRoot);
    // Step 3: the permissions key exists with the rule, and the env key stays.
    const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
    assert.deepEqual(settings, { env: { A: "1" }, permissions: { allow: ["SendMessage"] } });
}
test("test_addSendMessageAllowRuleToProjectSettings_adds_permissions_when_missing", test_addSendMessageAllowRuleToProjectSettings_adds_permissions_when_missing);

function test_addSendMessageAllowRuleToProjectSettings_leaves_file_bytes_when_rule_exists() {
    // Scenario: a settings file that has the rule is not written again.  Step 1: write a file with odd spacing.
    const projectRoot = makeTemporaryFolder();
    mkdirSync(join(projectRoot, ".claude"));
    const settingsPath = join(projectRoot, ".claude", "settings.json");
    const originalText = '{"permissions":   {"allow": ["SendMessage"]}}';
    writeFileSync(settingsPath, originalText);
    // Step 2: add the rule.
    addSendMessageAllowRuleToProjectSettings(projectRoot);
    // Step 3: the file text is the same, byte for byte.
    assert.equal(readFileSync(settingsPath, "utf8"), originalText);
}
test("test_addSendMessageAllowRuleToProjectSettings_leaves_file_bytes_when_rule_exists", test_addSendMessageAllowRuleToProjectSettings_leaves_file_bytes_when_rule_exists);

function test_addSendMessageAllowRuleToProjectSettings_throws_on_bad_json() {
    // Scenario: a settings file with bad JSON makes the function throw.  Step 1: write a file that is not JSON.
    const projectRoot = makeTemporaryFolder();
    mkdirSync(join(projectRoot, ".claude"));
    writeFileSync(join(projectRoot, ".claude", "settings.json"), "{ not json");
    // Step 2: add the rule, and the call throws.
    function addRuleToBadSettings() {
        addSendMessageAllowRuleToProjectSettings(projectRoot);
    }
    assert.throws(addRuleToBadSettings);
}
test("test_addSendMessageAllowRuleToProjectSettings_throws_on_bad_json", test_addSendMessageAllowRuleToProjectSettings_throws_on_bad_json);
