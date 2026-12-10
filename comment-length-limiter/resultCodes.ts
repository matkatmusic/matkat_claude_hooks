// Shared result codes for task 189. Append-only: each converted function's codes register here.
export class ResultCodeRegistry {
    private static instance: ResultCodeRegistry | undefined;
    public readonly names: Record<number, string> = {};
    private constructor() {}
    public static getInstance(): ResultCodeRegistry {
        if (ResultCodeRegistry.instance === undefined)
            ResultCodeRegistry.instance = new ResultCodeRegistry();
        return ResultCodeRegistry.instance;
    }
    public static addResultCode(value: number, name: string): number {
        const resultCodeNames = ResultCodeRegistry.getInstance().names;
        if (resultCodeNames[value] !== undefined)
            throw new Error(`result code ${value} already taken by ${resultCodeNames[value]}`);
        resultCodeNames[value] = name;
        return value;
    }
    public static readonly LEASE_COMPATIBLE_WITH_INTENT = ResultCodeRegistry.addResultCode(400, "LEASE_COMPATIBLE_WITH_INTENT");
    public static readonly LEASE_INCOMPATIBLE_WITH_INTENT = ResultCodeRegistry.addResultCode(401, "LEASE_INCOMPATIBLE_WITH_INTENT");
    public static readonly STATUS_PATH_IGNORABLE = ResultCodeRegistry.addResultCode(402, "STATUS_PATH_IGNORABLE");
    public static readonly STATUS_PATH_NOT_IGNORABLE = ResultCodeRegistry.addResultCode(403, "STATUS_PATH_NOT_IGNORABLE");
    public static readonly NOTES_FILE_CONTAINED = ResultCodeRegistry.addResultCode(404, "NOTES_FILE_CONTAINED");
    public static readonly NOTES_FILE_NOT_CONTAINED = ResultCodeRegistry.addResultCode(405, "NOTES_FILE_NOT_CONTAINED");
    public static readonly MERGE_COMMITS_ALREADY_RECORDED = ResultCodeRegistry.addResultCode(406, "MERGE_COMMITS_ALREADY_RECORDED");
    public static readonly MERGE_COMMITS_NOT_RECORDED = ResultCodeRegistry.addResultCode(407, "MERGE_COMMITS_NOT_RECORDED");
    public static readonly GIT_REF_EXISTS = ResultCodeRegistry.addResultCode(408, "GIT_REF_EXISTS");
    public static readonly GIT_REF_NOT_FOUND = ResultCodeRegistry.addResultCode(409, "GIT_REF_NOT_FOUND");
    public static readonly DONE_MARKER_STAGED = ResultCodeRegistry.addResultCode(700, "DONE_MARKER_STAGED");
    public static readonly DONE_MARKER_NOT_STAGED = ResultCodeRegistry.addResultCode(701, "DONE_MARKER_NOT_STAGED");
    public static readonly COMPLETE_MARKER_PRESENT = ResultCodeRegistry.addResultCode(702, "COMPLETE_MARKER_PRESENT");
    public static readonly COMPLETE_MARKER_ABSENT = ResultCodeRegistry.addResultCode(703, "COMPLETE_MARKER_ABSENT");
    public static readonly PATH_IS_FILE = ResultCodeRegistry.addResultCode(704, "PATH_IS_FILE");
    public static readonly PATH_IS_NOT_FILE = ResultCodeRegistry.addResultCode(705, "PATH_IS_NOT_FILE");
    public static readonly BODY_LOOKS_LIKE_CODE = ResultCodeRegistry.addResultCode(706, "BODY_LOOKS_LIKE_CODE");
    public static readonly BODY_LOOKS_LIKE_PROSE = ResultCodeRegistry.addResultCode(707, "BODY_LOOKS_LIKE_PROSE");
    public static readonly STARTS_NEW_COMMENT_RUN = ResultCodeRegistry.addResultCode(708, "STARTS_NEW_COMMENT_RUN");
    public static readonly CONTINUES_COMMENT_RUN = ResultCodeRegistry.addResultCode(709, "CONTINUES_COMMENT_RUN");
    public static readonly RUN_IS_PROSE = ResultCodeRegistry.addResultCode(710, "RUN_IS_PROSE");
    public static readonly RUN_IS_NOT_PROSE = ResultCodeRegistry.addResultCode(711, "RUN_IS_NOT_PROSE");
    public static readonly REWRITE_NEEDED = ResultCodeRegistry.addResultCode(712, "REWRITE_NEEDED");
    public static readonly REWRITE_NOT_NEEDED = ResultCodeRegistry.addResultCode(713, "REWRITE_NOT_NEEDED");
    public static readonly REFLOW_EMITTED = ResultCodeRegistry.addResultCode(714, "REFLOW_EMITTED");
    public static readonly REFLOW_NOT_EMITTED = ResultCodeRegistry.addResultCode(715, "REFLOW_NOT_EMITTED");
    public static readonly BLOCKER_ENTRY_REMOVED = ResultCodeRegistry.addResultCode(716, "BLOCKER_ENTRY_REMOVED");
    public static readonly BLOCKER_ENTRY_NOT_FOUND = ResultCodeRegistry.addResultCode(717, "BLOCKER_ENTRY_NOT_FOUND");
    public static readonly HEAD_DETACHED = ResultCodeRegistry.addResultCode(200, "HEAD_DETACHED");
    public static readonly HEAD_ON_BRANCH = ResultCodeRegistry.addResultCode(201, "HEAD_ON_BRANCH");
    public static readonly PATH_WITHIN_CHECKOUT = ResultCodeRegistry.addResultCode(202, "PATH_WITHIN_CHECKOUT");
    public static readonly PATH_OUTSIDE_CHECKOUT = ResultCodeRegistry.addResultCode(203, "PATH_OUTSIDE_CHECKOUT");
    public static readonly IDENTITIES_MATCH = ResultCodeRegistry.addResultCode(204, "IDENTITIES_MATCH");
    public static readonly IDENTITIES_DIFFER = ResultCodeRegistry.addResultCode(205, "IDENTITIES_DIFFER");
    public static readonly REBASE_IN_PROGRESS = ResultCodeRegistry.addResultCode(100, "REBASE_IN_PROGRESS");
    public static readonly REBASE_NOT_IN_PROGRESS = ResultCodeRegistry.addResultCode(101, "REBASE_NOT_IN_PROGRESS");
    public static readonly REF_PRESENT = ResultCodeRegistry.addResultCode(102, "REF_PRESENT");
    public static readonly REF_ABSENT = ResultCodeRegistry.addResultCode(103, "REF_ABSENT");
    public static readonly PATH_EXISTS_IN_TREE = ResultCodeRegistry.addResultCode(104, "PATH_EXISTS_IN_TREE");
    public static readonly PATH_MISSING_FROM_TREE = ResultCodeRegistry.addResultCode(105, "PATH_MISSING_FROM_TREE");
    public static readonly CONSOLIDATION_CHANGED_FROM_BASE = ResultCodeRegistry.addResultCode(106, "CONSOLIDATION_CHANGED_FROM_BASE");
    public static readonly CONSOLIDATION_UNCHANGED_FROM_BASE = ResultCodeRegistry.addResultCode(107, "CONSOLIDATION_UNCHANGED_FROM_BASE");
    public static readonly MERGE_PIPELINE_FOLD_FAILED = ResultCodeRegistry.addResultCode(108, "MERGE_PIPELINE_FOLD_FAILED");
    public static readonly MERGE_PIPELINE_CONSOLIDATION_ABORTED = ResultCodeRegistry.addResultCode(109, "MERGE_PIPELINE_CONSOLIDATION_ABORTED");
    public static readonly MERGE_PIPELINE_BASE_DRIFTED = ResultCodeRegistry.addResultCode(110, "MERGE_PIPELINE_BASE_DRIFTED");
    public static readonly MERGE_PIPELINE_ARCHIVAL_VALIDATION_FAILED = ResultCodeRegistry.addResultCode(111, "MERGE_PIPELINE_ARCHIVAL_VALIDATION_FAILED");
    public static readonly MERGE_PIPELINE_PUBLICATION_FAILED = ResultCodeRegistry.addResultCode(112, "MERGE_PIPELINE_PUBLICATION_FAILED");
    public static readonly MERGE_PIPELINE_COMPLETED = ResultCodeRegistry.addResultCode(113, "MERGE_PIPELINE_COMPLETED");
    public static readonly LAP_REMAINING = ResultCodeRegistry.addResultCode(114, "LAP_REMAINING");
    public static readonly LAPS_EXHAUSTED = ResultCodeRegistry.addResultCode(115, "LAPS_EXHAUSTED");
    public static readonly LAP_COMPLETE = ResultCodeRegistry.addResultCode(116, "LAP_COMPLETE");
    public static readonly LAP_NOT_COMPLETE = ResultCodeRegistry.addResultCode(117, "LAP_NOT_COMPLETE");
    public static readonly ARCHIVE_REQUEST_COMPLETE = ResultCodeRegistry.addResultCode(118, "ARCHIVE_REQUEST_COMPLETE");
    public static readonly ARCHIVE_REQUEST_INCOMPLETE = ResultCodeRegistry.addResultCode(119, "ARCHIVE_REQUEST_INCOMPLETE");
    public static readonly ROOT_INTEGRATION_OID_EXISTS = ResultCodeRegistry.addResultCode(120, "ROOT_INTEGRATION_OID_EXISTS");
    public static readonly ROOT_INTEGRATION_OID_MISSING = ResultCodeRegistry.addResultCode(121, "ROOT_INTEGRATION_OID_MISSING");
    public static readonly APPROVAL_INPUTS_STILL_AUTHORIZED = ResultCodeRegistry.addResultCode(122, "APPROVAL_INPUTS_STILL_AUTHORIZED");
    public static readonly APPROVAL_INPUTS_DRIFTED = ResultCodeRegistry.addResultCode(123, "APPROVAL_INPUTS_DRIFTED");
    public static readonly CHECKOUT_TRANSITION_OK = ResultCodeRegistry.addResultCode(124, "CHECKOUT_TRANSITION_OK");
    public static readonly CHECKOUT_TRANSITION_FAILED = ResultCodeRegistry.addResultCode(125, "CHECKOUT_TRANSITION_FAILED");
    public static readonly GIT_PATH_PRESENT = ResultCodeRegistry.addResultCode(126, "GIT_PATH_PRESENT");
    public static readonly GIT_PATH_ABSENT = ResultCodeRegistry.addResultCode(127, "GIT_PATH_ABSENT");
    public static readonly RELATED_TESTS_PASSED = ResultCodeRegistry.addResultCode(300, "RELATED_TESTS_PASSED");
    public static readonly RELATED_TESTS_FAILED = ResultCodeRegistry.addResultCode(301, "RELATED_TESTS_FAILED");
    public static readonly COMPLETE_SUITE_PASSED = ResultCodeRegistry.addResultCode(302, "COMPLETE_SUITE_PASSED");
    public static readonly COMPLETE_SUITE_FAILED = ResultCodeRegistry.addResultCode(303, "COMPLETE_SUITE_FAILED");
    public static readonly CHANGE_COVERED_BY_OWNERSHIP = ResultCodeRegistry.addResultCode(304, "CHANGE_COVERED_BY_OWNERSHIP");
    public static readonly CHANGE_NOT_COVERED_BY_OWNERSHIP = ResultCodeRegistry.addResultCode(305, "CHANGE_NOT_COVERED_BY_OWNERSHIP");
    public static readonly RESOLUTION_ANSWER_PRESENT = ResultCodeRegistry.addResultCode(306, "RESOLUTION_ANSWER_PRESENT");
    public static readonly RESOLUTION_ANSWER_ABSENT = ResultCodeRegistry.addResultCode(307, "RESOLUTION_ANSWER_ABSENT");
    public static readonly RESOLUTION_REQUEST_NEEDED = ResultCodeRegistry.addResultCode(308, "RESOLUTION_REQUEST_NEEDED");
    public static readonly RESOLUTION_REQUEST_NOT_NEEDED = ResultCodeRegistry.addResultCode(309, "RESOLUTION_REQUEST_NOT_NEEDED");
    public static readonly BASE_RECONCILIATION_ANSWER_PRESENT = ResultCodeRegistry.addResultCode(310, "BASE_RECONCILIATION_ANSWER_PRESENT");
    public static readonly BASE_RECONCILIATION_ANSWER_ABSENT = ResultCodeRegistry.addResultCode(311, "BASE_RECONCILIATION_ANSWER_ABSENT");
    public static readonly AUTHORIZATION_DRIFT_NOT_DETECTED = ResultCodeRegistry.addResultCode(312, "AUTHORIZATION_DRIFT_NOT_DETECTED");
    public static readonly AUTHORIZATION_DRIFT_DETECTED = ResultCodeRegistry.addResultCode(313, "AUTHORIZATION_DRIFT_DETECTED");
    public static readonly EXERCISE_METHOD_ACTIONABLE = ResultCodeRegistry.addResultCode(314, "EXERCISE_METHOD_ACTIONABLE");
    public static readonly EXERCISE_METHOD_NOT_ACTIONABLE = ResultCodeRegistry.addResultCode(315, "EXERCISE_METHOD_NOT_ACTIONABLE");
    public static readonly WORKTREE_HOLDS_RETAINED_WORK = ResultCodeRegistry.addResultCode(600, "WORKTREE_HOLDS_RETAINED_WORK");
    public static readonly WORKTREE_HOLDS_NO_RETAINED_WORK = ResultCodeRegistry.addResultCode(601, "WORKTREE_HOLDS_NO_RETAINED_WORK");
    public static readonly ORIGIN_REMOTE_PRESENT = ResultCodeRegistry.addResultCode(602, "ORIGIN_REMOTE_PRESENT");
    public static readonly ORIGIN_REMOTE_ABSENT = ResultCodeRegistry.addResultCode(603, "ORIGIN_REMOTE_ABSENT");
    public static readonly TASK_HAS_TESTS = ResultCodeRegistry.addResultCode(604, "TASK_HAS_TESTS");
    public static readonly TASK_HAS_NO_TESTS = ResultCodeRegistry.addResultCode(605, "TASK_HAS_NO_TESTS");
    public static readonly ARCHIVE_WELL_FORMED = ResultCodeRegistry.addResultCode(606, "ARCHIVE_WELL_FORMED");
    public static readonly ARCHIVE_MALFORMED = ResultCodeRegistry.addResultCode(607, "ARCHIVE_MALFORMED");
    public static readonly PATH_IS_TEST_FILE = ResultCodeRegistry.addResultCode(608, "PATH_IS_TEST_FILE");
    public static readonly PATH_IS_NOT_TEST_FILE = ResultCodeRegistry.addResultCode(609, "PATH_IS_NOT_TEST_FILE");
    public static readonly TASK_IS_OPEN = ResultCodeRegistry.addResultCode(610, "TASK_IS_OPEN");
    public static readonly TASK_IS_NOT_OPEN = ResultCodeRegistry.addResultCode(611, "TASK_IS_NOT_OPEN");
    public static readonly SOURCE_LOCK_REACHABLE = ResultCodeRegistry.addResultCode(500, "SOURCE_LOCK_REACHABLE");
    public static readonly SOURCE_LOCK_UNREACHABLE = ResultCodeRegistry.addResultCode(501, "SOURCE_LOCK_UNREACHABLE");
    public static readonly PATH_TRACKED_AT_HEAD = ResultCodeRegistry.addResultCode(502, "PATH_TRACKED_AT_HEAD");
    public static readonly PATH_NOT_TRACKED_AT_HEAD = ResultCodeRegistry.addResultCode(503, "PATH_NOT_TRACKED_AT_HEAD");
    public static readonly OCCURRENCE_COMMIT_SUCCEEDED = ResultCodeRegistry.addResultCode(504, "OCCURRENCE_COMMIT_SUCCEEDED");
    public static readonly OCCURRENCE_COMMIT_FAILED = ResultCodeRegistry.addResultCode(505, "OCCURRENCE_COMMIT_FAILED");
    public static readonly TEST_REVIEW_ALREADY_AMENDED = ResultCodeRegistry.addResultCode(506, "TEST_REVIEW_ALREADY_AMENDED");
    public static readonly TEST_REVIEW_NOT_YET_AMENDED = ResultCodeRegistry.addResultCode(507, "TEST_REVIEW_NOT_YET_AMENDED");
    public static readonly TASK_BRANCH_REMAINS = ResultCodeRegistry.addResultCode(508, "TASK_BRANCH_REMAINS");
    public static readonly TASK_BRANCH_ABSENT = ResultCodeRegistry.addResultCode(509, "TASK_BRANCH_ABSENT");
    public static readonly HOOK_OVERRIDE_REQUESTED = ResultCodeRegistry.addResultCode(510, "HOOK_OVERRIDE_REQUESTED");
    public static readonly HOOK_OVERRIDE_NOT_REQUESTED = ResultCodeRegistry.addResultCode(511, "HOOK_OVERRIDE_NOT_REQUESTED");
    public static readonly ALL_SUITES_PASSED = ResultCodeRegistry.addResultCode(512, "ALL_SUITES_PASSED");
    public static readonly SUITE_FAILURE_DETECTED = ResultCodeRegistry.addResultCode(513, "SUITE_FAILURE_DETECTED");
}
// Registers a code so a printed result shows its name, never a bare integer.
export function getResultCode(value: number, name: string): number {
    return ResultCodeRegistry.addResultCode(value, name);
}
export function getResultCodeName(value: number): string {
    const name = ResultCodeRegistry.getInstance().names[value];
    if (name === undefined)
        throw new Error(`unknown result code ${value}`);
    return name;
}
