var judges = DATA.judges;
var records = DATA.records;
var picked = "C";

function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function judgeOf(key) {
  for (var i = 0; i < judges.length; i++) if (judges[i].key === key) return judges[i];
}
function stateObj(rec, key) {
  return key === "A"
    ? { userPrompt: rec.prompt }
    : { earlierAssistantMessage: rec.previousAssistant, userPrompt: rec.prompt };
}
function stateText(rec, key) {
  return JSON.stringify(stateObj(rec, key), null, 2);
}
function allStatesText(key) {
  var states = [];
  for (var i = 0; i < records.length; i++) states.push(stateObj(records[i], key));
  return JSON.stringify({ states: states }, null, 2);
}
function yesCount(rec, key) {
  var n = 0;
  for (var i = 0; i < 3; i++) if (rec.votes[key][i]) n++;
  return n;
}
function judgeSaysClear(rec, key) { return yesCount(rec, key) >= 2; }
function disagrees(rec, key) { return judgeSaysClear(rec, key) !== (rec.label === "clear"); }

function labelValue(parent, label, value) {
  var s = el("span");
  s.appendChild(el("span", "lbl", label + ": "));
  s.appendChild(el("span", "val", value));
  parent.appendChild(s);
}

function selectNode(node) {
  var range = document.createRange();
  range.selectNodeContents(node);
  var sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function makeCopyButton(label, getText, getNode) {
  var wrap = el("span", "copywrap");
  var btn = el("button", "", label);
  btn.type = "button";
  var note = el("span", "note");
  note.setAttribute("role", "status");
  btn.addEventListener("click", function () {
    note.textContent = "";
    navigator.clipboard.writeText(getText()).then(
      function () { note.textContent = "Copied"; },
      function () { selectNode(getNode()); note.textContent = "Press Cmd+C"; }
    );
  });
  wrap.appendChild(btn);
  wrap.appendChild(document.createTextNode(" "));
  wrap.appendChild(note);
  return wrap;
}
