// Shared result codes for task 189. Append-only: each converted function's codes register here.
class ResultCodeRegistry {
    private static instance: ResultCodeRegistry | undefined;
    public readonly names: Record<number, string> = {};
    private constructor() {}
    public static getInstance(): ResultCodeRegistry {
        if (ResultCodeRegistry.instance === undefined)
            ResultCodeRegistry.instance = new ResultCodeRegistry();
        return ResultCodeRegistry.instance;
    }
}
// Registers a code so a printed result shows its name, never a bare integer.
export function getResultCode(value: number, name: string): number {
    const resultCodeNames = ResultCodeRegistry.getInstance().names;
    if (resultCodeNames[value] !== undefined)
        throw new Error(`result code ${value} already taken by ${resultCodeNames[value]}`);
    resultCodeNames[value] = name;
    return value;
}
export function getResultCodeName(value: number): string {
    const name = ResultCodeRegistry.getInstance().names[value];
    if (name === undefined)
        throw new Error(`unknown result code ${value}`);
    return name;
}
export const LEASE_COMPATIBLE_WITH_INTENT = getResultCode(400, "LEASE_COMPATIBLE_WITH_INTENT");
export const LEASE_INCOMPATIBLE_WITH_INTENT = getResultCode(401, "LEASE_INCOMPATIBLE_WITH_INTENT");
export const STATUS_PATH_IGNORABLE = getResultCode(402, "STATUS_PATH_IGNORABLE");
export const STATUS_PATH_NOT_IGNORABLE = getResultCode(403, "STATUS_PATH_NOT_IGNORABLE");
export const NOTES_FILE_CONTAINED = getResultCode(404, "NOTES_FILE_CONTAINED");
export const NOTES_FILE_NOT_CONTAINED = getResultCode(405, "NOTES_FILE_NOT_CONTAINED");
export const MERGE_COMMITS_ALREADY_RECORDED = getResultCode(406, "MERGE_COMMITS_ALREADY_RECORDED");
export const MERGE_COMMITS_NOT_RECORDED = getResultCode(407, "MERGE_COMMITS_NOT_RECORDED");
export const GIT_REF_EXISTS = getResultCode(408, "GIT_REF_EXISTS");
export const GIT_REF_NOT_FOUND = getResultCode(409, "GIT_REF_NOT_FOUND");
export const DONE_MARKER_STAGED = getResultCode(700, "DONE_MARKER_STAGED");
export const DONE_MARKER_NOT_STAGED = getResultCode(701, "DONE_MARKER_NOT_STAGED");
export const COMPLETE_MARKER_PRESENT = getResultCode(702, "COMPLETE_MARKER_PRESENT");
export const COMPLETE_MARKER_ABSENT = getResultCode(703, "COMPLETE_MARKER_ABSENT");
export const PATH_IS_FILE = getResultCode(704, "PATH_IS_FILE");
export const PATH_IS_NOT_FILE = getResultCode(705, "PATH_IS_NOT_FILE");
export const BODY_LOOKS_LIKE_CODE = getResultCode(706, "BODY_LOOKS_LIKE_CODE");
export const BODY_LOOKS_LIKE_PROSE = getResultCode(707, "BODY_LOOKS_LIKE_PROSE");
export const STARTS_NEW_COMMENT_RUN = getResultCode(708, "STARTS_NEW_COMMENT_RUN");
export const CONTINUES_COMMENT_RUN = getResultCode(709, "CONTINUES_COMMENT_RUN");
export const RUN_IS_PROSE = getResultCode(710, "RUN_IS_PROSE");
export const RUN_IS_NOT_PROSE = getResultCode(711, "RUN_IS_NOT_PROSE");
export const REWRITE_NEEDED = getResultCode(712, "REWRITE_NEEDED");
export const REWRITE_NOT_NEEDED = getResultCode(713, "REWRITE_NOT_NEEDED");
export const REFLOW_EMITTED = getResultCode(714, "REFLOW_EMITTED");
export const REFLOW_NOT_EMITTED = getResultCode(715, "REFLOW_NOT_EMITTED");
export const BLOCKER_ENTRY_REMOVED = getResultCode(716, "BLOCKER_ENTRY_REMOVED");
export const BLOCKER_ENTRY_NOT_FOUND = getResultCode(717, "BLOCKER_ENTRY_NOT_FOUND");
export const HEAD_DETACHED = getResultCode(200, "HEAD_DETACHED");
export const HEAD_ON_BRANCH = getResultCode(201, "HEAD_ON_BRANCH");
export const PATH_WITHIN_CHECKOUT = getResultCode(202, "PATH_WITHIN_CHECKOUT");
export const PATH_OUTSIDE_CHECKOUT = getResultCode(203, "PATH_OUTSIDE_CHECKOUT");
export const IDENTITIES_MATCH = getResultCode(204, "IDENTITIES_MATCH");
export const IDENTITIES_DIFFER = getResultCode(205, "IDENTITIES_DIFFER");
export const REBASE_IN_PROGRESS = getResultCode(100, "REBASE_IN_PROGRESS");
export const REBASE_NOT_IN_PROGRESS = getResultCode(101, "REBASE_NOT_IN_PROGRESS");
export const REF_PRESENT = getResultCode(102, "REF_PRESENT");
export const REF_ABSENT = getResultCode(103, "REF_ABSENT");
export const PATH_EXISTS_IN_TREE = getResultCode(104, "PATH_EXISTS_IN_TREE");
export const PATH_MISSING_FROM_TREE = getResultCode(105, "PATH_MISSING_FROM_TREE");
export const CONSOLIDATION_CHANGED_FROM_BASE = getResultCode(106, "CONSOLIDATION_CHANGED_FROM_BASE");
export const CONSOLIDATION_UNCHANGED_FROM_BASE = getResultCode(107, "CONSOLIDATION_UNCHANGED_FROM_BASE");
export const MERGE_PIPELINE_FOLD_FAILED = getResultCode(108, "MERGE_PIPELINE_FOLD_FAILED");
export const MERGE_PIPELINE_CONSOLIDATION_ABORTED = getResultCode(109, "MERGE_PIPELINE_CONSOLIDATION_ABORTED");
export const MERGE_PIPELINE_BASE_DRIFTED = getResultCode(110, "MERGE_PIPELINE_BASE_DRIFTED");
export const MERGE_PIPELINE_ARCHIVAL_VALIDATION_FAILED = getResultCode(111, "MERGE_PIPELINE_ARCHIVAL_VALIDATION_FAILED");
export const MERGE_PIPELINE_PUBLICATION_FAILED = getResultCode(112, "MERGE_PIPELINE_PUBLICATION_FAILED");
export const MERGE_PIPELINE_COMPLETED = getResultCode(113, "MERGE_PIPELINE_COMPLETED");
export const LAP_REMAINING = getResultCode(114, "LAP_REMAINING");
export const LAPS_EXHAUSTED = getResultCode(115, "LAPS_EXHAUSTED");
export const LAP_COMPLETE = getResultCode(116, "LAP_COMPLETE");
export const LAP_NOT_COMPLETE = getResultCode(117, "LAP_NOT_COMPLETE");
export const ARCHIVE_REQUEST_COMPLETE = getResultCode(118, "ARCHIVE_REQUEST_COMPLETE");
export const ARCHIVE_REQUEST_INCOMPLETE = getResultCode(119, "ARCHIVE_REQUEST_INCOMPLETE");
export const ROOT_INTEGRATION_OID_EXISTS = getResultCode(120, "ROOT_INTEGRATION_OID_EXISTS");
export const ROOT_INTEGRATION_OID_MISSING = getResultCode(121, "ROOT_INTEGRATION_OID_MISSING");
export const APPROVAL_INPUTS_STILL_AUTHORIZED = getResultCode(122, "APPROVAL_INPUTS_STILL_AUTHORIZED");
export const APPROVAL_INPUTS_DRIFTED = getResultCode(123, "APPROVAL_INPUTS_DRIFTED");
export const CHECKOUT_TRANSITION_OK = getResultCode(124, "CHECKOUT_TRANSITION_OK");
export const CHECKOUT_TRANSITION_FAILED = getResultCode(125, "CHECKOUT_TRANSITION_FAILED");
export const GIT_PATH_PRESENT = getResultCode(126, "GIT_PATH_PRESENT");
export const GIT_PATH_ABSENT = getResultCode(127, "GIT_PATH_ABSENT");
export const RELATED_TESTS_PASSED = getResultCode(300, "RELATED_TESTS_PASSED");
export const RELATED_TESTS_FAILED = getResultCode(301, "RELATED_TESTS_FAILED");
export const COMPLETE_SUITE_PASSED = getResultCode(302, "COMPLETE_SUITE_PASSED");
export const COMPLETE_SUITE_FAILED = getResultCode(303, "COMPLETE_SUITE_FAILED");
export const CHANGE_COVERED_BY_OWNERSHIP = getResultCode(304, "CHANGE_COVERED_BY_OWNERSHIP");
export const CHANGE_NOT_COVERED_BY_OWNERSHIP = getResultCode(305, "CHANGE_NOT_COVERED_BY_OWNERSHIP");
export const RESOLUTION_ANSWER_PRESENT = getResultCode(306, "RESOLUTION_ANSWER_PRESENT");
export const RESOLUTION_ANSWER_ABSENT = getResultCode(307, "RESOLUTION_ANSWER_ABSENT");
export const RESOLUTION_REQUEST_NEEDED = getResultCode(308, "RESOLUTION_REQUEST_NEEDED");
export const RESOLUTION_REQUEST_NOT_NEEDED = getResultCode(309, "RESOLUTION_REQUEST_NOT_NEEDED");
export const BASE_RECONCILIATION_ANSWER_PRESENT = getResultCode(310, "BASE_RECONCILIATION_ANSWER_PRESENT");
export const BASE_RECONCILIATION_ANSWER_ABSENT = getResultCode(311, "BASE_RECONCILIATION_ANSWER_ABSENT");
export const AUTHORIZATION_DRIFT_NOT_DETECTED = getResultCode(312, "AUTHORIZATION_DRIFT_NOT_DETECTED");
export const AUTHORIZATION_DRIFT_DETECTED = getResultCode(313, "AUTHORIZATION_DRIFT_DETECTED");
export const EXERCISE_METHOD_ACTIONABLE = getResultCode(314, "EXERCISE_METHOD_ACTIONABLE");
export const EXERCISE_METHOD_NOT_ACTIONABLE = getResultCode(315, "EXERCISE_METHOD_NOT_ACTIONABLE");
export const WORKTREE_HOLDS_RETAINED_WORK = getResultCode(600, "WORKTREE_HOLDS_RETAINED_WORK");
export const WORKTREE_HOLDS_NO_RETAINED_WORK = getResultCode(601, "WORKTREE_HOLDS_NO_RETAINED_WORK");
export const ORIGIN_REMOTE_PRESENT = getResultCode(602, "ORIGIN_REMOTE_PRESENT");
export const ORIGIN_REMOTE_ABSENT = getResultCode(603, "ORIGIN_REMOTE_ABSENT");
export const TASK_HAS_TESTS = getResultCode(604, "TASK_HAS_TESTS");
export const TASK_HAS_NO_TESTS = getResultCode(605, "TASK_HAS_NO_TESTS");
export const ARCHIVE_WELL_FORMED = getResultCode(606, "ARCHIVE_WELL_FORMED");
export const ARCHIVE_MALFORMED = getResultCode(607, "ARCHIVE_MALFORMED");
export const PATH_IS_TEST_FILE = getResultCode(608, "PATH_IS_TEST_FILE");
export const PATH_IS_NOT_TEST_FILE = getResultCode(609, "PATH_IS_NOT_TEST_FILE");
export const TASK_IS_OPEN = getResultCode(610, "TASK_IS_OPEN");
export const TASK_IS_NOT_OPEN = getResultCode(611, "TASK_IS_NOT_OPEN");
export const SOURCE_LOCK_REACHABLE = getResultCode(500, "SOURCE_LOCK_REACHABLE");
export const SOURCE_LOCK_UNREACHABLE = getResultCode(501, "SOURCE_LOCK_UNREACHABLE");
export const PATH_TRACKED_AT_HEAD = getResultCode(502, "PATH_TRACKED_AT_HEAD");
export const PATH_NOT_TRACKED_AT_HEAD = getResultCode(503, "PATH_NOT_TRACKED_AT_HEAD");
export const OCCURRENCE_COMMIT_SUCCEEDED = getResultCode(504, "OCCURRENCE_COMMIT_SUCCEEDED");
export const OCCURRENCE_COMMIT_FAILED = getResultCode(505, "OCCURRENCE_COMMIT_FAILED");
export const TEST_REVIEW_ALREADY_AMENDED = getResultCode(506, "TEST_REVIEW_ALREADY_AMENDED");
export const TEST_REVIEW_NOT_YET_AMENDED = getResultCode(507, "TEST_REVIEW_NOT_YET_AMENDED");
export const TASK_BRANCH_REMAINS = getResultCode(508, "TASK_BRANCH_REMAINS");
export const TASK_BRANCH_ABSENT = getResultCode(509, "TASK_BRANCH_ABSENT");
export const HOOK_OVERRIDE_REQUESTED = getResultCode(510, "HOOK_OVERRIDE_REQUESTED");
export const HOOK_OVERRIDE_NOT_REQUESTED = getResultCode(511, "HOOK_OVERRIDE_NOT_REQUESTED");
export const ALL_SUITES_PASSED = getResultCode(512, "ALL_SUITES_PASSED");
export const SUITE_FAILURE_DETECTED = getResultCode(513, "SUITE_FAILURE_DETECTED");
