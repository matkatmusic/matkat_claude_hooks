const FIRED_WRONG_REASONS = [
  "Quoted text (user words, tool output, task title), not the agent's own claim",
  'Already handled in the same turn (AskUserQuestion or TaskCreate used)',
  'Item is an open task already',
  "Described finished work or the user's next step, not open work",
  'Rhetorical question, no answer needed',
  'Other',
];
const MISSED_REASONS = [
  'Plain-text question the user had to answer',
  'Open work with no task',
  'Repo-state claim not confirmed',
  'Bug report with no task',
  'Named an open task without checking',
  'Skipped by the task-list rule',
  'Buried in a long reply',
  'Other',
];
const LONG_PROMPT_LENGTH = 300;

const data = JSON.parse(document.getElementById('data').textContent);
const marks = data.marks;

function el(id) { return document.getElementById(id); }

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function readMark(uuid, question) {
  const replyMark = marks[uuid];
  if (replyMark === undefined) return { verdict: null, reason: '', note: '' };
  return replyMark.checks[question];
}

function drawCount() {
  let markedCount = 0;
  let totalCount = 0;
  for (const row of data.rows) {
    for (const check of row.checks) {
      totalCount++;
      const mark = readMark(row.uuid, check.question);
      if (mark.verdict !== null) markedCount++;
    }
  }
  el('count').textContent = 'marked ' + markedCount + ' of ' + totalCount + ' rows';
}

async function saveMark(row, question, verdict, reason, note) {
  const body = { replyUuid: row.uuid, question: question, verdict: verdict, reason: reason, note: note };
  const response = await fetch('/mark', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) {
    el('error').textContent = 'Save failed: HTTP ' + response.status + ' ' + (await response.text());
    return;
  }
  el('error').textContent = '';
  if (marks[row.uuid] === undefined) {
    const checks = {};
    for (const check of row.checks) checks[check.question] = { state: check.state, phrase: check.phrase, verdict: null, reason: '', note: '' };
    marks[row.uuid] = { promptText: row.promptText, replyText: row.replyText, checks: checks };
  }
  marks[row.uuid].checks[question] = await response.json();
  drawCount();
}

async function saveExpectedAction(row, expectedAction) {
  const body = { replyUuid: row.uuid, expectedAction: expectedAction };
  const response = await fetch('/expected-action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) {
    el('error').textContent = 'Save failed: HTTP ' + response.status + ' ' + (await response.text());
    return;
  }
  el('error').textContent = '';
  data.expectedActions[row.uuid] = (await response.json()).expectedAction;
}

function makeExpectedActionLabel(row) {
  const label = make('label', 'expected-action', 'expected action: ');
  const select = make('select');
  for (const value of ['', 'ask', 'task', 'askAndTask', 'none']) {
    const option = make('option', '', value);
    option.value = value;
    option.selected = value === (data.expectedActions[row.uuid] ?? '');
    select.appendChild(option);
  }
  select.addEventListener('change', function () { saveExpectedAction(row, select.value); });
  label.appendChild(select);
  return label;
}

async function copyBatchState() {
  const response = await fetch('/batch-state');
  if (!response.ok) {
    el('error').textContent = 'Batch state failed: HTTP ' + response.status + ' ' + (await response.text());
    return;
  }
  el('error').textContent = '';
  const states = await response.json();
  await navigator.clipboard.writeText(JSON.stringify(states, null, 2));
  el('copyBatch').textContent = 'Copied ' + states.length + ' states';
}
