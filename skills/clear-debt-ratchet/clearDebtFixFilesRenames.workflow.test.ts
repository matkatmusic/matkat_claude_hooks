// Off: the fix helpers no longer propose names. One helper per function picks each name in the rename phase.
// // The fix workflow returns the new names that the helpers propose in their reports.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { createValues, executeWorkflow } from "./fixWorkflowTestHelper.ts";
//
// async function assertRenameLineIsReturnedAsAProposedRename(): Promise<void> {
//     // The report of one helper holds one rename line between other lines.
//     const reports = { "/a.ts": "I fixed the file.\nrename: /a.ts thing -> computeThing\nNo other work." };
//     // Run the workflow.
//     const run = await executeWorkflow(createValues(["/a.ts"], 1), [], reports);
//     // The result holds the path, the old name and the new name.
//     assert.deepEqual(run.result.proposedRenames, [{ path: "/a.ts", oldName: "thing", newName: "computeThing" }]);
// }
//
// async function assertReportWithoutARenameLineGivesNoProposedRename(): Promise<void> {
//     // The report of one helper holds no rename line.
//     const reports = { "/a.ts": "I fixed the file." };
//     // Run the workflow.
//     const run = await executeWorkflow(createValues(["/a.ts"], 1), [], reports);
//     // The list is empty.
//     assert.deepEqual(run.result.proposedRenames, []);
// }
//
// async function assertTwoRenameLinesGiveTwoProposedRenames(): Promise<void> {
//     // The report of one helper holds two rename lines.
//     const reports = { "/a.ts": "rename: /a.ts thing -> computeThing\nrename: /a.ts other -> getOther" };
//     // Run the workflow.
//     const run = await executeWorkflow(createValues(["/a.ts"], 1), [], reports);
//     // The result holds both, in the order of the report.
//     const expected = [{ path: "/a.ts", oldName: "thing", newName: "computeThing" }, { path: "/a.ts", oldName: "other", newName: "getOther" }];
//     assert.deepEqual(run.result.proposedRenames, expected);
// }
//
// test("test_rename_line_in_a_report_is_returned_as_a_proposed_rename", assertRenameLineIsReturnedAsAProposedRename);
//
// test("test_report_without_a_rename_line_gives_no_proposed_rename", assertReportWithoutARenameLineGivesNoProposedRename);
//
// test("test_two_rename_lines_in_one_report_give_two_proposed_renames", assertTwoRenameLinesGiveTwoProposedRenames);
