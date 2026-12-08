function makeSelect(reasons, selected) {
  const select = make('select');
  for (const reason of reasons) {
    const option = make('option', '', reason);
    option.value = reason;
    option.selected = reason === selected;
    select.appendChild(option);
  }
  return select;
}

function makeControls(row, check, rowIndex, checkIndex) {
  const mark = readMark(row.uuid, check.question);
  const controls = make('div', 'controls');
  const radioName = 'r' + rowIndex + '-' + checkIndex;
  const verdicts = [['correct', 'Correct'], ['wrong', 'Fired wrong'], ['missed', 'Missed']];
  const current = mark.verdict;
  const detail = make('span', 'controls');
  const select = makeSelect(current === 'missed' ? MISSED_REASONS : FIRED_WRONG_REASONS, mark.reason);
  const note = make('input');
  note.type = 'text';
  note.placeholder = 'other / note';
  note.value = mark.note;
  detail.append(select, note);
  detail.hidden = current === null || current === 'correct';
  function sendCurrent(verdict) {
    saveMark(row, check.question, verdict, verdict === 'correct' ? '' : select.value, verdict === 'correct' ? '' : note.value);
  }
  for (const pair of verdicts) {
    const label = make('label');
    const radio = make('input');
    radio.type = 'radio';
    radio.name = radioName;
    radio.checked = pair[0] === current;
    radio.addEventListener('change', function () {
      const reasons = pair[0] === 'missed' ? MISSED_REASONS : FIRED_WRONG_REASONS;
      select.replaceChildren(...makeSelect(reasons, '').children);
      detail.hidden = pair[0] === 'correct';
      sendCurrent(pair[0]);
    });
    label.append(radio, ' ' + pair[1]);
    controls.appendChild(label);
  }
  select.addEventListener('change', function () { sendCurrent(readChecked(controls)); });
  note.addEventListener('change', function () { sendCurrent(readChecked(controls)); });
  controls.appendChild(detail);
  return controls;
}

function readChecked(controls) {
  const verdicts = ['correct', 'wrong', 'missed'];
  const radios = controls.querySelectorAll('input[type="radio"]');
  for (let i = 0; i < radios.length; i++) {
    if (radios[i].checked) return verdicts[i];
  }
  return 'correct';
}

function makeCheckRow(row, check, rowIndex, checkIndex) {
  const isFired = check.state.startsWith('fired');
  const box = make('div', 'check' + (isFired ? ' is-fired' : ''));
  box.appendChild(make('div', 'question', check.question));
  box.appendChild(make('div', 'state ' + (isFired ? 'fired' : 'quiet'), check.state));
  box.appendChild(makeControls(row, check, rowIndex, checkIndex));
  if (check.phrase !== '') box.appendChild(make('div', 'phrase', 'sentence: ' + check.phrase));
  return box;
}

function makePrompt(promptText) {
  const isLong = promptText.length > LONG_PROMPT_LENGTH;
  if (!isLong) return make('div', 'prompt', promptText);
  const details = make('details', 'prompt');
  details.appendChild(make('summary', '', promptText.slice(0, 120) + '…'));
  details.append(promptText);
  return details;
}

function drawReplies() {
  const onlyFires = el('onlyFires').checked;
  const box = el('replies');
  box.replaceChildren();
  for (let rowIndex = 0; rowIndex < data.rows.length; rowIndex++) {
    const row = data.rows[rowIndex];
    let hasFire = false;
    for (const check of row.checks) {
      if (check.state.startsWith('fired')) hasFire = true;
    }
    if (onlyFires && !hasFire) continue;
    const section = make('section', 'reply');
    section.appendChild(make('div', 'reply-meta', 'reply ' + (rowIndex + 1) + ' of ' + data.rows.length));
    section.appendChild(makeExpectedActionLabel(row));
    section.appendChild(makePrompt(row.promptText));
    section.appendChild(make('div', 'reply-text', row.replyText));
    for (let checkIndex = 0; checkIndex < row.checks.length; checkIndex++) {
      section.appendChild(makeCheckRow(row, row.checks[checkIndex], rowIndex, checkIndex));
    }
    box.appendChild(section);
  }
}

el('onlyFires').addEventListener('change', drawReplies);
el('copyBatch').addEventListener('click', copyBatchState);
drawCount();
drawReplies();
