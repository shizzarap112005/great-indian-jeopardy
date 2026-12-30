/* THE PAGE: host controls, audience window, saving, and keeping the two windows in step. */
(function () {
  const E = Engine, B = QUESTION_BANK, { esc, num, para } = Stage, $ = (s, r) => (r || document).querySelector(s);
  const SAVE = "tgij.game", VIEW = "tgij.view", LIVE = "tgij.live";
  const audience = location.hash === "#audience";
  const now = () => Date.now();
  let state = null, inGame = false, modal = null, bankOpen = false, view = { phase: "home" }, stageKey = "", lastSeen = 0, savedOK = true;

  /* ---------- storage; the game still runs if the browser blocks it ---------- */
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing saved */ } }
  };
  const tab = { get() { try { return sessionStorage.getItem(LIVE); } catch (e) { return null; } }, set(v) { try { v ? sessionStorage.setItem(LIVE, "1") : sessionStorage.removeItem(LIVE); } catch (e) { /* optional */ } } };
  let chan = null; try { chan = new BroadcastChannel("tgij"); } catch (e) { /* storage events still work */ }
  const send = (m) => { if (chan) try { chan.postMessage(m); } catch (e) { /* other window closed */ } };

  function publish() { view = inGame ? E.view(state) : { phase: "home" }; store.set(VIEW, view); send({ type: "view", view }); }
  function save() { if (state) savedOK = store.set(SAVE, state); }
  function commit() { save(); publish(); render(); }

  /* ---------- drawing ---------- */
  const cache = {};
  function put(sel, html) {
    if (cache[sel] === html) return false;
    const el = $(sel), f = document.activeElement, key = f && el.contains(f) && f.dataset.k;
    const pos = key && f.selectionStart !== undefined ? f.selectionStart : null, y = $(".scroll", el) ? $(".scroll", el).scrollTop : 0;
    el.innerHTML = html; cache[sel] = html;
    if (key) { const n = el.querySelector(`[data-k="${CSS.escape(key)}"]`); if (n && !n.disabled) { n.focus({ preventScroll: true }); try { if (pos !== null) n.setSelectionRange(pos, pos); } catch (e) { /* not a text field */ } } }
    if (y && $(".scroll", el)) $(".scroll", el).scrollTop = y;
    return true;
  }
  const btn = (a, label, o) => { o = o || {}; return `<button data-a="${a}"${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ""} data-k="${o.k || a + (o.v === undefined ? "" : o.v)}" class="${o.c || ""}"${o.off ? " disabled" : ""}${o.t ? ` title="${esc(o.t)}"` : ""}${o.l ? ` aria-label="${esc(o.l)}"` : ""}${o.p !== undefined ? ` aria-pressed="${o.p}"` : ""}>${label}</button>`; };

  function render() {
    if (!audience) view = inGame ? E.view(state) : { phase: "home" };
    const v = view, d = Stage.draw(v, !audience), body = document.body;
    body.className = (audience ? "audience" : "host") + " p-" + v.phase + (v.question || v.tie || (v.final && v.final.clue) ? " has-clue" : "");
    body.dataset.look = v.phase === "board2" || v.phase === "trans2" ? "two" : ["transF", "final", "winner"].includes(v.phase) ? "final" : "one";
    put("#top", topBar(v));
    put("#teams", v.teams ? teamBar(v) : "");
    if (!audience) put("#dock", dock(v));
    const changed = put("#stage", d.html);
    if (d.key !== stageKey) {
      stageKey = d.key; const s = $("#stage"); s.classList.remove("enter"); void s.offsetWidth; s.classList.add("enter"); clearTimeout(s.t); s.t = setTimeout(() => s.classList.remove("enter"), 1300);
      Stage.confetti(false); if (v.phase === "winner" && !v.tie && (v.champion !== null || v.shared)) Stage.confetti(true);
      if (v.question) $("#say").textContent = v.question.cat.name + ", " + v.question.value + " points. " + v.question.clue;
    }
    if (changed || true) Stage.fit();
    Stage.tick(v); renderModal();
  }

  function topBar(v) {
    const label = { home: "", intro: "Round 1", board1: "Round 1: Jeopardy", trans2: "Round 2", board2: "Round 2: Double Jeopardy", transF: "Round 3", final: "Round 3: Final Jeopardy", winner: "Final results" }[v.phase];
    const s = state && state.settings;
    return `<div class="brand">The Great Indian <b>Jeopardy</b></div><div class="round">${label ? `<b>${label}</b>` : ""}${v.remaining !== undefined ? `<span>${v.remaining} question${v.remaining === 1 ? "" : "s"} left</span>` : ""}</div>` +
      (audience ? `<nav>${btn("full", "Full screen", { c: "quiet" })}</nav>` : `<nav aria-label="Game tools">${inGame ? btn("undo", "Undo", { off: !state.undo.length, t: "Undo the last score (Z)" }) + btn("redo", "Redo", { off: !state.redo.length, t: "Redo (Shift+Z)" }) + btn("modal", "Scores", { v: "scores" }) + btn("modal", "Settings", { v: "settings" }) : ""}${btn("modal", "Question bank", { v: "bank" })}${btn("tv", "TV screen", { t: "Open the audience window", c: now() - lastSeen < 13000 ? "live" : "" })}${inGame ? btn("mute", s.muted ? "Sound off" : "Sound on", { p: s.muted, l: s.muted ? "Sound is off. Turn it on" : "Sound is on. Mute it", t: "Mute (M)" }) : ""}${btn("full", "Full screen", { t: "Full screen (F)" })}</nav>`);
  }

  function teamBar(v) {
    const q = v.question, scored = q && q.marks.some((m) => m.kind === "right");
    return v.teams.map((t, i) => {
      const m = q && q.marks.find((x) => x.t === i), sel = q && q.selected === i, top = v.ranks.find((r) => r.t === i);
      const tag = m ? (m.kind === "right" ? "✓ Correct" : "✗ Incorrect") : sel ? "Answering" : top.rank === 1 && v.ranks.some((r) => r.rank > 1) ? (v.phase === "winner" ? "✓ " + (v.tie || (v.champion === null && !v.shared) ? "Tied" : "Champion") : "Leading") : "";
      const name = !audience && q && !m && !scored ? `<button class="name" data-a="select" data-v="${i}" data-k="sel${i}" aria-pressed="${!!sel}" title="Select team (${i + 1})">${esc(t.name)}</button>` : `<span class="name">${esc(t.name)}</span>`;
      const ctl = audience || !q ? "" : m ? `<div class="mark">${btn("unmark", "Take back " + (m.kind === "right" ? "+" : "−") + q.value, { v: i, c: "quiet" })}</div>`
        : `<div class="mark">${btn("award", "✓ +" + q.value, { v: i + ",1", c: "yes", off: scored, l: t.name + " correct, add " + q.value })}${btn("award", "✗ −" + q.value, { v: i + ",0", c: "no", off: scored, l: t.name + " incorrect, subtract " + q.value })}</div>`;
      return `<div class="team t${i}${sel ? " sel" : ""}${m ? " " + m.kind : ""}"><div class="line">${name}<em>${tag}</em></div><output class="${t.score < 0 ? "neg" : ""}">${num(t.score)}</output>${ctl}</div>`;
    }).join("");
  }

  /* ---------- host controls under the big screen ---------- */
  const names = () => (state ? state.teams : ["", "", "", ""]);
  const notes = (q) => `<div class="notes"><p><b>${esc(q.answer)}</b></p>${q.accept.length ? `<p>Also accept: ${q.accept.map(esc).join("; ")}</p>` : ""}<p>${esc(q.explain)}</p>${q.sources.length ? `<p class="src">Sources: ${q.sources.map((s) => (s[1] ? `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>` : esc(s[0]))).join("; ")}</p>` : ""}</div>`;
  const peek = (q) => btn("notes", state.settings.notes ? "Hide host notes" : "Host notes", { p: state.settings.notes, t: "Private answer and explanation (P)", c: "quiet" }) + (state.settings.notes ? notes(q) : "");
  function timerCtl() {
    const t = state.timer, run = t.ends !== null, fin = state.phase === "final";
    return `<div class="group" role="group" aria-label="Timer">${btn("timer", run ? "Pause" : t.on && t.left < t.secs * 1000 && !t.done ? "Resume" : "Start timer", { c: "gold", off: t.on && !run && t.left <= 0, t: "Timer (T)" })}${btn("treset", "Reset", { off: !t.on })}${fin ? btn("extend", "+15 s", { v: 15 }) + btn("extend", "+30 s", { v: 30 }) : ""}
      <label>Seconds <select data-a="secs" data-k="secs">${[15, 30, 45, 60].map((n) => `<option${n === t.secs ? " selected" : ""}>${n}</option>`).join("")}</select></label>${fin ? "" : btn("toff", t.on ? "Timer off" : "Timer on", { p: !t.on, c: "quiet" })}</div>`;
  }

  function dock(v) {
    if (!inGame) return homeDock();
    const s = state, f = s.final, row = (h) => `<div class="row">${h}</div>`;
    if (v.question) {
      const q = B.byId[s.current.id], m = E.marks(s, q.id), done = m.some((e) => e.kind === "right" || e.kind === "none");
      return row(btn("reveal", "Reveal Answer", { c: "gold big", off: s.current.revealed, t: "Reveal (R)" }) + timerCtl() + btn("none", "No one got it", { off: done, t: "Mark unanswered (N)" }) + btn("back", "Back to Board", { c: "big", t: "Back (B)" })) + `<div class="row">${peek(q)}</div>`;
    }
    switch (v.phase) {
      case "intro": return row(btn("go", "Begin Round 1", { v: "board1", c: "gold big" }));
      case "board1": return row(btn("skip", v.remaining ? "Skip to Double Jeopardy" : "Go to Double Jeopardy", { v: "trans2", c: "quiet" }));
      case "board2": return row(btn("goask", "Back to Round 1 board", { v: "board1", c: "quiet" }) + btn("skip", v.remaining ? "Skip to Final Jeopardy" : "Go to Final Jeopardy", { v: "transF", c: "quiet" }));
      case "trans2": return row(btn("go", "Begin Double Jeopardy", { v: "board2", c: "gold big" }) + btn("go", "Back to Round 1 board", { v: "board1", c: "quiet" }));
      case "transF": return row(btn("go", "Begin Final Jeopardy", { v: "final", c: "gold big" }) + btn("go", "Back to Round 2 board", { v: "board2", c: "quiet" }));
      case "final": return finalDock(f, row);
      case "winner": return winnerDock(v, row);
    }
    return "";
  }
  function homeDock() {
    const saved = state && E.valid(state), n = names();
    return `<div class="home">${saved ? `<div class="resume">${btn("resume", "Resume Game", { c: "gold big" })}<span>${n.map((x, i) => esc(x) + " " + num(E.scores(state)[i])).join(" · ")}</span></div>` : ""}
      <form data-form="new"><fieldset><legend>Name your four teams</legend>${[0, 1, 2, 3].map((i) => `<label>Team ${i + 1}<input id="name${i}" data-k="name${i}" maxlength="24" autocomplete="off" placeholder="${["Godavari Gladiators", "Charminar Champions", "Vijayanagara Victors", "Kohinoor Kings"][i]}" value="${/^Team \d$/.test(n[i]) ? "" : esc(n[i])}"></label>`).join("")}</fieldset>
      <button class="${saved ? "" : "gold"} big" data-k="new">Start New Game</button>${btn("modal", "How to host", { v: "help", c: "quiet" })}</form></div>`;
  }

  function finalDock(f, row) {
    const s = state;
    if (f.stage === "pick") return row(`<label class="wide">Final question (only you should see this list)<select data-a="pickFinal" data-k="pickFinal"><option value="">Choose a category…</option>${B.categories.map((c) => `<option value="final-${c.id}"${f.qid === "final-" + c.id ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>${btn("anyFinal", "Pick for me")}${btn("f", "Reveal Category", { v: "showCategory", c: "gold big", off: !f.qid })}${btn("go", "Back", { v: "transF", c: "quiet" })}`) + (f.qid ? `<div class="row">${btn("notes", state.settings.notes ? "Hide private preview" : "Private preview", { p: state.settings.notes, c: "quiet" })}${state.settings.notes ? `<div class="notes"><div>${para(B.byId[f.qid].clue)}</div></div>` + notes(B.byId[f.qid]) : ""}</div>` : "");
    if (f.stage === "category") return row(btn("f", "Take Wagers", { v: "openWagers", c: "gold big" }) + peek(B.byId[f.qid]));
    if (f.stage === "wagers") return `<div class="cards">${s.teams.map((t, i) => { const max = E.maxWager(s, i), on = f.locked[i]; return `<form class="card${on ? " on" : ""}" data-form="wager" data-v="${i}"><b>${esc(t)}</b><span>Can wager 0 to ${num(max)}</span>${on ? `<div class="row"><span class="lockd">✓ Locked</span>${btn("peekWager", "Show", { v: i, c: "quiet", l: "Show " + t + "’s wager" })}${btn("unlock", "Change", { v: i, c: "quiet" })}</div>` : `<div class="row"><input class="secret" id="wager${i}" data-k="wager${i}" inputmode="numeric" autocomplete="off" aria-label="Wager for ${esc(t)}, hidden as you type" placeholder="Wager" value="${esc(f.wagers[i])}"><button class="gold" data-k="lock${i}">Lock</button>${btn("private", "Private entry", { v: i + ",wager", c: "quiet", l: "Private wager entry for " + t })}</div>`}</form>`; }).join("")}</div>` +
      row(btn("f", "Reveal the Final Question", { v: "showFinalQuestion", c: "gold big", off: !f.locked.every(Boolean) }) + `<span class="hint">${f.locked.every(Boolean) ? "All wagers are locked." : "Lock all four wagers to continue. Numbers stay hidden as you type."}</span>`);
    if (f.stage === "question") return row(timerCtl() + btn("f", "Go to the Reveal", { v: "toReveal", c: "gold big" }) + peek(B.byId[f.qid])) +
      `<div class="cards">${s.teams.map((t, i) => `<div class="card"><b>${esc(t)}</b><div class="row"><input class="secret" id="answer${i}" data-k="answer${i}" autocomplete="off" maxlength="200" aria-label="Answer from ${esc(t)}, hidden as you type" placeholder="Answer (optional)" value="${esc(f.answers[i])}">${btn("private", "Private entry", { v: i + ",answer", c: "quiet", l: "Private answer entry for " + t })}</div></div>`).join("")}</div>`;
    if (!f.correctShown) return row(btn("f", "Reveal the Correct Answer", { v: "showCorrect", c: "gold big" }) + peek(B.byId[f.qid]));
    const t = E.finalTurn(s), fix = f.order.filter((x) => E.finalMark(s, x));
    const undoable = fix.length ? `<div class="row small"><span class="hint">Marked wrongly?</span>${fix.map((x) => btn("unfinal", "Redo " + esc(s.teams[x]), { v: x, c: "quiet" })).join("")}</div>` : "";
    if (t === null) return row(btn("go", "Announce the Winner", { v: "winner", c: "gold big" })) + undoable;
    return row(`<b class="now">${esc(s.teams[t])}</b>` + (!f.answerShown[t] ? btn("showTeam", "Show Answer", { v: t + ",answer", c: "gold big" }) : !f.wagerShown[t] ? btn("showTeam", "Show Wager", { v: t + ",wager", c: "gold big" })
      : btn("markFinal", "✓ Correct", { v: t + ",1", c: "yes big" }) + btn("markFinal", "✗ Incorrect", { v: t + ",0", c: "no big" })) + peek(B.byId[f.qid])) + undoable;
  }

  function winnerDock(v, row) {
    const s = state;
    if (v.tie) { const q = B.byId[s.tie.qid]; return row(btn("tieReveal", "Reveal Answer", { c: "gold", off: s.tie.revealed }) + `<span class="hint">First correct answer wins:</span>` + v.winners.map((t) => btn("tieWin", "✓ " + esc(s.teams[t]), { v: t, c: "yes" })).join("") + btn("tieWin", "Nobody got it", { v: "none" }) + peek(q)); }
    const tied = v.winners.length > 1 && v.champion === null && !v.shared, left = E.tieLeft(s);
    return row((tied ? (left.length ? btn("openTie", "Sudden-Death Tie-Breaker", { c: "gold big" }) : `<span class="hint">All tie-breakers have been used.</span>`) + btn("share", "Share the title") : btn("victory", Sound.playing() === "victory" ? "Stop music" : "Victory music", { c: "gold" })) + btn("go", "Back to final answers", { v: "final", c: "quiet" }) + btn("ask", "Start New Game", { v: "newGame" }));
  }

  /* ---------- pop-up panels ---------- */
  const kinds = { right: "Correct", wrong: "Incorrect", none: "No answer", manual: "Manual change", fright: "Final: correct", fwrong: "Final: incorrect" };
  function modalHTML(m) {
    const head = (t) => `<header><h2>${t}</h2>${btn("close", "Close", { c: "quiet" })}</header>`, s = state;
    if (m.type === "confirm") return `<header><h2>${m.title}</h2></header><p>${m.text}</p><footer>${btn("close", m.no || "Cancel", { c: "big" })}${m.buttons.map((b, i) => btn("yes", b[0], { v: i, c: "gold big" })).join("")}</footer>`;
    if (m.type === "help") return head("How to host") + `<div class="scroll text"><ol>
      <li><b>Connect the TV.</b> Set the TV as a second, extended display. Choose <b>TV screen</b>, drag the new window onto the TV, and make it full screen. Both windows must be in the same browser on the same computer.</li>
      <li><b>Only have one screen?</b> Show this window. Answers stay hidden unless you open Host notes or the Question bank.</li>
      <li><b>Play.</b> Choose a point value, read the clue aloud, and start the timer. Under each team, use ✓ to add points or ✗ to take them away. After a wrong answer, another team can try.</li>
      <li><b>Fix mistakes.</b> Use Undo, or open Scores to reverse any entry or change a score by hand. Choose a used tile to restore it.</li>
      <li><b>Final Jeopardy.</b> Collect paper wagers and type them in. The numbers stay hidden until you reveal them.</li></ol>
      <h3>Keyboard</h3><p><kbd>←↑↓→</kbd> move around the board, <kbd>R</kbd> reveal, <kbd>T</kbd> start or pause the timer, <kbd>1</kbd>–<kbd>4</kbd> choose a team, then <kbd>C</kbd> correct or <kbd>X</kbd> incorrect, <kbd>N</kbd> no answer, <kbd>B</kbd> back to board, <kbd>P</kbd> host notes, <kbd>Z</kbd> undo, <kbd>Shift</kbd>+<kbd>Z</kbd> redo, <kbd>M</kbd> mute, <kbd>F</kbd> full screen</p></div>`;
    if (m.type === "tv") return head("Open the TV screen") + `<div class="text"><p>Your browser did not open a second window. Open one yourself:</p><ol><li>Open a new window in this same browser.</li><li>Go to this page’s address with <b>#audience</b> added at the end:</li></ol><p><code>${esc(location.href.split("#")[0])}#audience</code></p><p>Then move that window to the TV.</p></div>`;
    if (m.type === "private") {
      const [t, kind] = [m.t, m.kind], wager = kind === "wager";
      return head(esc(s.teams[t]) + ": private " + kind) + `<form data-form="private" class="private"><p>${wager ? "Everyone else, look away! Enter any whole number from 0 to " + num(E.maxWager(s, t)) + "." : "Everyone else, look away! Enter your team’s answer."}</p><input class="secret" id="privateBox" data-k="privateBox" autocomplete="off" maxlength="200" ${wager ? 'inputmode="numeric"' : ""} aria-label="${wager ? "Wager" : "Answer"}, hidden as you type" value="${wager ? "" : esc(s.final.answers[t])}"><footer>${btn("unhide", "Show or hide what I type", { c: "quiet" })}<button class="gold big" data-k="psave">${wager ? "Lock Wager" : "Save Answer"}</button></footer></form>`;
    }
    if (m.type === "scores") {
      const sc = E.scores(s), dead = (e) => (e.off ? ' class="off"' : "");
      return head("Scores and history") + `<div class="adjust">${s.teams.map((t, i) => `<form data-form="adjust" data-v="${i}"><input id="rename${i}" data-k="rename${i}" data-rename="${i}" maxlength="24" value="${esc(t)}" aria-label="Name of team ${i + 1}"><output>${num(sc[i])}</output><input id="amount${i}" data-k="amount${i}" inputmode="numeric" placeholder="Points" aria-label="Points for ${esc(t)}"><button data-sign="1" data-k="plus${i}" class="yes">Add</button><button data-sign="-1" data-k="minus${i}" class="no">Subtract</button></form>`).join("")}</div>
        <div class="scroll"><table><thead><tr><th>Time</th><th>Team</th><th>What happened</th><th>Change</th><th>Score after</th><th></th></tr></thead><tbody>${s.log.length ? s.log.slice().reverse().map((e) => { const q = e.q && B.byId[e.q], cat = q && q.cat && B.categories.find((c) => c.id === q.cat).short; return `<tr${dead(e)}><td>${new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</td><td>${e.t === null ? "" : esc(s.teams[e.t])}</td><td>${kinds[e.kind]}${q && q.value ? `, ${cat} ${q.value}` : ""}</td><td>${e.t === null ? "" : (e.d > 0 ? "+" : "") + num(e.d)}</td><td>${e.t === null ? "" : num(e.before + e.d)}</td><td>${e.off ? "Reversed" : btn("reverse", "Reverse", { v: e.id, c: "quiet" })}</td></tr>`; }).join("") : '<tr><td colspan="6">No points have been scored yet.</td></tr>'}</tbody></table></div>`;
    }
    if (m.type === "settings") {
      const c = s.settings, chk = (k, l) => `<label class="check"><input type="checkbox" data-a="set" data-v="${k}" data-k="set${k}"${c[k] ? " checked" : ""}>${l}</label>`;
      return head("Settings") + `<div class="scroll"><div class="sets"><section><h3>Question timer</h3><label>Seconds <select data-a="setSecs" data-k="setSecs">${[15, 30, 45, 60].map((n) => `<option${n === c.secs ? " selected" : ""}>${n}</option>`).join("")}</select></label>${chk("timerOn", "Show the timer on every question")}${chk("autoStart", "Start it as soon as a question opens")}</section>
        <section><h3>Sound</h3>${chk("sfx", "Sound effects")}${chk("music", "Countdown music in Final Jeopardy")}${chk("questionMusic", "Countdown music on regular questions")}${chk("muted", "Mute everything")}</section>
        <section><h3>Game</h3><p>${savedOK ? "This game saves itself in this browser after every change." : "This browser is blocking storage, so the game will be lost if you close the page."}</p><div class="row">${btn("ask", "Start New Game", { v: "newGame" })}${btn("ask", "Reset Game", { v: "reset" })}${btn("home", "Title screen", { c: "quiet" })}</div></section></div></div>`;
    }
    if (m.type === "bank") {
      if (!bankOpen) return head("Question bank") + `<p>This shows every question with its answer. Make sure the players cannot see this screen.</p><footer>${btn("bankShow", "Show questions and answers", { c: "gold big" })}</footer>`;
      const tabs = [["1", "Round 1"], ["2", "Round 2"], ["3", "Final"], ["4", "Tie-breakers"]], cur = m.tab || "1";
      const list = Object.values(B.byId).filter((q) => String(q.round) === cur);
      return head("Question bank") + `<div class="row tabs">${tabs.map((t) => btn("tab", t[1], { v: t[0], p: t[0] === cur })).join("")}</div><div class="scroll">${list.map((q) => `<details><summary><b>${esc(B.categories.find((c) => c.id === q.cat).short)}${q.value ? " " + q.value : ""}</b> <span>${esc(q.clue.replace(/\s+/g, " "))}</span>${inGame && s.used[q.id] ? " <em>Used</em>" : ""}</summary><div class="notes">${para(q.clue)}</div>${notes(q)}</details>`).join("")}</div>`;
    }
    return "";
  }
  function renderModal() {
    const d = $("#modal");
    if (!modal) { if (d.open) d.close(); cache["#modal"] = d.innerHTML = ""; return; }
    put("#modal", modalHTML(modal)); d.className = "m-" + modal.type;
    if (!d.open) { d.showModal(); const f = modal.type === "private" ? $("#privateBox") : d.querySelector("button"); if (f) f.focus(); }
  }
  const show = (m) => { modal = m; render(); };
  const ask = (title, text, buttons, no) => show({ type: "confirm", title, text, buttons, no });
  let toastT; function toast(msg) { const t = $("#toast"); t.textContent = msg; (modal ? $("#modal") : document.body).appendChild(t); t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 4200); }

  /* ---------- actions ---------- */
  function music() {
    if (audience || !inGame) return Sound.music(null);
    const s = state.settings, run = state.timer.ends !== null;
    if (run && (state.phase === "final" ? s.music : s.questionMusic)) Sound.music("countdown"); else if (Sound.playing() === "countdown") Sound.music(null);
  }
  function begin(list) { state = E.newGame(list, state && state.settings); enter(); Sound.fx("round"); }
  function enter() { inGame = true; tab.set(true); modal = null; Sound.set(state.settings); commit(); }
  const team = (v) => { const [t, x] = v.split(","); return [Number(t), x]; };

  const act = {
    modal: (v) => { if (v === "bank") bankOpen = false; show({ type: v }); }, close: () => { modal = null; render(); },
    bankShow: () => { bankOpen = true; render(); }, tab: (v) => { modal.tab = v; render(); $("#modal .scroll").scrollTop = 0; },
    full: () => { const d = document, on = d.fullscreenElement || d.webkitFullscreenElement, el = d.documentElement; const p = on ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (el.requestFullscreen || el.webkitRequestFullscreen || (() => Promise.reject())).call(el); if (p && p.catch) p.catch(() => toast("This browser did not allow full screen here. Try its own View menu.")); },
    tv: () => { let w = null; try { w = window.open(location.href.split("#")[0] + "#audience", "tgij-audience", "width=1280,height=720"); } catch (e) { /* blocked */ } if (!w) show({ type: "tv" }); },
    resume: () => { enter(); toast("Welcome back. Everything is as you left it."); },
    home: () => { E.pause(state, now()); save(); inGame = false; tab.set(false); modal = null; music(); commit(); },
    open: (v) => { E.open(state, v); if (state.settings.timerOn && state.settings.autoStart) E.start(state, now()); Sound.fx("pick"); commit(); },
    usedTile: (v) => { const q = B.byId[v], o = E.outcome(state, v); ask("Restore this question?", `${esc(B.categories.find((c) => c.id === q.cat).name)}, ${q.value} points. ${o.res === "right" ? esc(state.teams[o.t]) + " answered it correctly." : "No one answered it correctly."}`, [["Restore and reverse its points", () => { E.restore(state, v); toast("Question restored and its points reversed."); }], ["Restore, keep points", () => { E.restore(state, v, true); toast("Question restored. Scores have not changed."); }]]); },
    reveal: () => { E.reveal(state); Sound.fx("show"); commit(); },
    none: () => { E.unanswered(state); commit(); toast("Marked as unanswered. Scores have not changed."); },
    back: () => { if (E.touched(state)) return leave(true); ask("Has this question been played?", "No answer has been scored or revealed yet.", [["Mark as used", () => leave(true, true)], ["Leave it on the board", () => leave(false, true)]]); },
    select: (v) => { E.select(state, Number(v)); commit(); },
    award: (v) => { const [t, x] = team(v); E.award(state, t, x === "1"); Sound.fx(x === "1" ? "right" : "wrong"); $("#say").textContent = state.teams[t] + (x === "1" ? " correct. " : " incorrect. ") + "Score " + E.scores(state)[t]; commit(); },
    unmark: (v) => { const e = E.marks(state, state.current.id).find((x) => x.t === Number(v)); E.reverse(state, [e.id]); commit(); },
    undo: () => { if (E.undo(state)) { commit(); toast("Undone."); } }, redo: () => { if (E.redo(state)) { commit(); toast("Redone."); } },
    reverse: (v) => { E.reverse(state, [Number(v)]); commit(); },
    timer: () => { state.timer.ends !== null ? E.pause(state, now()) : E.start(state, now()); commit(); },
    treset: () => { E.resetTimer(state); commit(); }, extend: (v) => { E.extend(state, Number(v)); commit(); },
    toff: () => { if (state.timer.on) { E.pause(state, now()); state.timer.on = false; } else E.resetTimer(state); commit(); },
    notes: () => { state.settings.notes = !state.settings.notes; commit(); },
    mute: () => { state.settings.muted = !state.settings.muted; Sound.set(state.settings); commit(); },
    go: (v) => { E.go(state, v); if (v === "winner") Sound.fx("win"); else if (v !== "transF" && v !== "board1") Sound.fx("round"); if (Sound.playing() === "victory") Sound.music(null); commit(); },
    goask: (v) => ask("Go back to Round 1?", "Scores and used questions stay as they are.", [["Go to Round 1", () => { E.go(state, v); }]]),
    skip: (v) => { const n = E.remaining(state, E.roundOf(state)), run = () => { E.go(state, v); Sound.fx("round"); }; if (!n) { run(); return commit(); } ask("Skip the remaining questions?", `${n} question${n === 1 ? " has" : "s have"} not been played. All scores carry over. You can come back to this board from the next screen.`, [["Skip ahead", run]], "Keep playing"); },
    anyFinal: () => { E.pickFinal(state, "final-" + B.categories[Math.floor(Math.random() * 6)].id); commit(); },
    f: (v) => { E[v](state); Sound.fx(v === "openWagers" || v === "toReveal" ? "pick" : v === "showCategory" ? "round" : "show"); commit(); },
    unlock: (v) => { E.unlockWager(state, Number(v)); commit(); },
    peekWager: (v) => ask(esc(state.teams[v]) + "’s wager", "Make sure no one else can see this screen, then choose Show.", [["Show", () => { ask(esc(state.teams[v]) + "’s wager", "<b>" + num(Number(state.final.wagers[v])) + "</b> points", [], "Hide"); return true; }]]),
    private: (v) => { const [t, kind] = team(v); show({ type: "private", t, kind }); },
    unhide: () => { const b = $("#privateBox"); b.classList.toggle("secret"); b.focus(); },
    showTeam: (v) => { const [t, w] = team(v); E.showTeam(state, t, w); Sound.fx("show"); commit(); },
    markFinal: (v) => { const [t, x] = team(v); E.markFinal(state, t, x === "1"); Sound.fx(x === "1" ? "right" : "wrong"); commit(); },
    unfinal: (v) => { E.reverse(state, [E.finalMark(state, Number(v)).id]); commit(); },
    openTie: () => { E.openTie(state); Sound.fx("round"); commit(); }, tieReveal: () => { state.tie.revealed = true; Sound.fx("show"); commit(); },
    tieWin: (v) => { E.endTie(state, v === "none" ? null : Number(v)); if (v !== "none") Sound.fx("win"); commit(); },
    share: () => { state.tie.shared = true; Sound.fx("win"); commit(); },
    victory: () => { Sound.music(Sound.playing() === "victory" ? null : "victory"); render(); },
    ask: (v) => v === "reset" ? ask("Reset this game?", "All scores, used questions and wagers will be erased. Team names and settings stay.", [["Reset Game", () => { begin(state.teams); return true; }]]) : ask("Start a new game?", "This ends the current game and erases its scores. You can enter new team names next.", [["Start New Game", () => { store.del(SAVE); const keep = state.settings; state = E.newGame([], keep); state.started = false; inGame = false; tab.set(false); modal = null; Sound.music(null); publish(); render(); const n = $("#name0"); if (n) n.focus(); return true; }]]),
    yes: (v) => { const f = modal.buttons[Number(v)][1]; modal = null; if (!f()) commit(); }
  };
  function leave(used, quiet) { const p = state.phase; E.close(state, used); if (state.phase !== p) Sound.fx("round"); if (!quiet) commit(); }

  const change = {
    secs: (v) => { E.setSecs(state, Number(v)); commit(); }, setSecs: (v) => { state.settings.secs = Number(v); commit(); },
    pickFinal: (v) => { if (v) E.pickFinal(state, v); else state.final.qid = null; commit(); },
    set: (v, el) => { state.settings[el.dataset.v] = el.checked; Sound.set(state.settings); commit(); }
  };
  const submit = {
    new: () => { const list = [0, 1, 2, 3].map((i) => $("#name" + i).value), go = () => { begin(list); return true; }; if (state && E.valid(state)) ask("Start a new game?", "Your saved game will be replaced and its scores erased.", [["Start New Game", go]]); else go(); },
    wager: (f) => { const t = Number(f.dataset.v); E.lockWager(state, t, $("#wager" + t).value); Sound.fx("lock"); commit(); toast(state.teams[t] + "’s wager is locked."); },
    private: () => { const { t, kind } = modal, v = $("#privateBox").value; if (kind === "wager") { E.lockWager(state, t, v); Sound.fx("lock"); } else state.final.answers[t] = v; modal = null; commit(); toast(state.teams[t] + (kind === "wager" ? "’s wager is locked." : "’s answer is saved.")); },
    adjust: (f, by) => { const t = Number(f.dataset.v), box = $("#amount" + t), a = box.value.trim(); if (!/^\d{1,7}$/.test(a) || !Number(a)) throw Error("Enter a whole number of points, such as 100."); E.adjust(state, t, (by && by.dataset.sign === "-1" ? -1 : 1) * Number(a)); commit(); }
  };
  const attempt = (fn) => { try { fn(); } catch (e) { toast(e.message); } if (!audience) music(); };

  document.addEventListener("click", (e) => { const b = e.target.closest("button[data-a]"); if (!b || b.disabled) return; Sound.unlock(); if (act[b.dataset.a]) attempt(() => act[b.dataset.a](b.dataset.v)); });
  document.addEventListener("change", (e) => {
    const el = e.target; if (el.dataset.rename !== undefined) { E.rename(state, Number(el.dataset.rename), el.value); return commit(); }
    if (el.dataset.a && change[el.dataset.a]) attempt(() => change[el.dataset.a](el.value, el));
  });
  document.addEventListener("submit", (e) => { e.preventDefault(); const f = e.target; attempt(() => submit[f.dataset.form](f, e.submitter)); });
  document.addEventListener("input", (e) => { /* keep unfinished wagers and answers through a refresh */
    const m = /^(wager|answer)(\d)$/.exec(e.target.id); if (m && state) { state.final[m[1] + "s"][m[2]] = e.target.value; save(); }
  });
  $("#modal").addEventListener("cancel", (e) => { e.preventDefault(); act.close(); });

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === "f") return attempt(() => act.full());
    if (audience || modal || !inGame) return;
    if (k.startsWith("arrow") && view.board && !view.question) {
      const p = document.activeElement.dataset.pos, d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      const [x, y] = p ? p.split(",").map(Number) : [-d[0], -d[1]], n = $(`[data-pos="${(x + d[0] + 6) % 6},${(y + d[1] + 5) % 5}"]`); e.preventDefault(); if (n) n.focus(); return;
    }
    if (k === "z") return attempt(() => (e.shiftKey ? act.redo : act.undo)());
    if (k === "m") return attempt(() => act.mute());
    const inQ = !!state.current, fq = state.phase === "final" && state.final.stage === "question";
    if (k === "t" && (inQ || fq)) return attempt(() => act.timer());
    if (k === "p" && (inQ || state.phase === "final")) return attempt(() => act.notes());
    if (!inQ) return;
    if (k === "r" && !state.current.revealed) attempt(() => act.reveal());
    else if (k === "b") attempt(() => act.back());
    else if (k === "n") attempt(() => act.none());
    else if (/^[1-4]$/.test(k)) attempt(() => act.select(k - 1));
    else if (k === "c" || k === "x") attempt(() => { const t = state.current.selected; if (t === null) throw Error("Choose a team first with keys 1 to 4."); act.award(t + "," + (k === "c" ? 1 : 0)); });
  });

  /* ---------- window sync and clock ---------- */
  if (chan) chan.onmessage = ({ data: m }) => {
    if (audience && m.type === "view") { view = m.view; render(); }
    if (!audience && m.type === "hello") { const was = now() - lastSeen < 13000; lastSeen = now(); if (m.first) publish(); if (!was) render(); }
  };
  addEventListener("storage", (e) => {
    if (audience && e.key === VIEW) { view = store.get(VIEW) || { phase: "home" }; render(); }
    if (!audience && e.key === SAVE) { const s = store.get(SAVE); if (E.valid(s)) { state = s; Sound.set(s.settings); render(); music(); } }
  });
  let beat = 0;
  setInterval(() => {
    if (!audience && inGame && state.timer.ends !== null && E.expire(state, now())) { Sound.fx("up"); $("#say").textContent = "Time’s up"; commit(); music(); }
    Stage.tick(view);
    if (++beat % 10 === 0) { if (audience) send({ type: "hello" }); else if ($("#top .live") && now() - lastSeen > 13000) render(); }
  }, 200);
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(Stage.fit, 80); });
  addEventListener("hashchange", () => location.reload());
  if (document.fonts) document.fonts.ready.then(Stage.fit);
  try { if (/^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => { /* offline copy is optional */ }); } catch (e) { /* not available in this browser */ }

  /* ---------- start ---------- */
  function boot(kept) {
    if (audience) { document.title = "TV screen: The Great Indian Jeopardy"; view = store.get(VIEW) || { phase: "home" }; send({ type: "hello", first: true }); return render(); }
    const s = kept && E.valid(kept.state) ? kept.state : store.get(SAVE);
    if (E.valid(s)) { state = s; inGame = !!(kept && kept.inGame) || !!tab.get(); Sound.set(s.settings); }
    publish(); render();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ state, inGame }));
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
})();
