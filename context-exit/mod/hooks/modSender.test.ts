import { test } from 'claude-code/testing';
import { verifyCommandSendSteps, verifyCommandWithoutWords, verifyFailedSendMessage, verifyNoCommandAfterFailedMove, verifyNoticeSubmit, verifyReadyFileWrite } from './modSenderTestHelpers';

test('test_mod_writes_the_ready_file_of_its_session', verifyReadyFileWrite);
test('test_mod_takes_the_inbox_file_turns_stop_hooks_off_runs_the_command_and_removes_the_taken_file', verifyCommandSendSteps);
test('test_mod_runs_no_command_when_the_inbox_file_is_gone_before_the_take', verifyNoCommandAfterFailedMove);
test('test_mod_runs_a_command_that_has_no_words_after_it', verifyCommandWithoutWords);
test('test_mod_submits_a_notice_as_a_prompt', verifyNoticeSubmit);
test('test_mod_shows_a_message_and_keeps_the_taken_file_when_the_send_throws', verifyFailedSendMessage);
