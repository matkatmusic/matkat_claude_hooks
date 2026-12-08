var scoreEl = document.getElementById("score");
var questionsPre = document.getElementById("questions");
var questionsCopy = document.getElementById("questionsCopy");
var cardsEl = document.getElementById("cards");
var filterBox = document.getElementById("onlyBad");
var countEl = document.getElementById("count");
var pickerEl = document.getElementById("picker");

questionsCopy.appendChild(makeCopyButton("Copy questions", function () { return questionsPre.textContent; }, function () { return questionsPre; }));
var statesPre = document.getElementById("states");
var statesTitle = document.getElementById("statesTitle");
document.getElementById("statesCopy").appendChild(makeCopyButton("Copy all states", function () { return statesPre.textContent; }, function () { return statesPre; }));

function renderScore() {
  var matches = 0, falseAlarms = 0, misses = 0, differ = 0;
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    var n = yesCount(r, picked);
    if (n !== 0 && n !== 3) differ++;
    if (!disagrees(r, picked)) matches++;
    else if (r.label === "clear") falseAlarms++;
    else misses++;
  }
  scoreEl.textContent = "";
  labelValue(scoreEl, "Matches your labels", matches + " of " + records.length);
  labelValue(scoreEl, "False alarms", String(falseAlarms));
  labelValue(scoreEl, "Misses", String(misses));
  labelValue(scoreEl, "Prompts where the 3 answers differ", String(differ));
}

function renderCards() {
  cardsEl.textContent = "";
  var shown = 0;
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    var bad = disagrees(r, picked);
    if (filterBox.checked && !bad) continue;
    shown++;
    var card = el("section", "card");
    var head = el("div", "row");
    labelValue(head, "Id", r.id);
    labelValue(head, "Your label", r.label);
    card.appendChild(head);
    if (r.label === "unclear" && r.reason) {
      var rs = el("div", "reason");
      rs.appendChild(el("span", "lbl", "Your reason: "));
      rs.appendChild(el("span", "", r.reason));
      card.appendChild(rs);
    }
    var vrow = el("div", "row");
    var yes = yesCount(r, picked);
    labelValue(vrow, "Haiku clear votes", yes + " of 3");
    labelValue(vrow, "Majority verdict", judgeSaysClear(r, picked) ? "clear" : "unclear");
    vrow.appendChild(el("span", bad ? "pill bad" : "pill ok", bad ? "disagrees with your label" : "matches your label"));
    card.appendChild(vrow);
    card.appendChild(el("div", "h", "State for judge " + picked));
    var pre = el("pre", "", stateText(r, picked));
    card.appendChild(pre);
    var actions = el("div", "actions");
    (function (rec, preNode) {
      actions.appendChild(makeCopyButton("Copy state", function () { return preNode.textContent; }, function () { return preNode; }));
    })(r, pre);
    actions.appendChild(makeCopyButton("Copy questions", function () { return questionsPre.textContent; }, function () { return questionsPre; }));
    card.appendChild(actions);
    cardsEl.appendChild(card);
  }
  countEl.textContent = "Showing " + shown + " of " + records.length + " prompts.";
}

function render() {
  var j = judgeOf(picked);
  questionsPre.textContent = j.questions;
  var buttons = pickerEl.querySelectorAll("button");
  for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute("aria-pressed", buttons[i].dataset.key === picked ? "true" : "false");
  statesPre.textContent = allStatesText(picked);
  statesTitle.textContent = "States JSON: all " + records.length + " prompts, judge " + picked;
  renderScore();
  renderCards();
}

for (var k = 0; k < judges.length; k++) {
  (function (j) {
    var b = el("button", "", "Judge " + j.key + ": " + j.name);
    b.type = "button";
    b.dataset.key = j.key;
    b.addEventListener("click", function () { picked = j.key; render(); });
    pickerEl.appendChild(b);
  })(judges[k]);
}
filterBox.addEventListener("change", renderCards);
render();
