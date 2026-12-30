/* GAME RULES. No page or browser code lives here, so tests/run.sh can check it directly.
 *
 * Every score change is one entry in state.log. A team's score is always the sum of its active
 * entries, so undo, redo and corrections can never leave a wrong total behind.
 * Functions that change the game throw an Error with a plain message when a move is not allowed.
 */
(function (root) {
  const BANK = root.QUESTION_BANK, Q = BANK.byId, T4 = [0, 1, 2, 3];
  const VERSION = 1;
  const fail = (m) => { throw new Error(m); };

  const defaultSettings = () => ({ secs: 30, timerOn: true, autoStart: false, sfx: true, music: true, questionMusic: false, muted: false, notes: false });
  const freshFinal = () => ({ qid: null, stage: "pick", locked: [false, false, false, false], wagers: ["", "", "", ""], answers: ["", "", "", ""], pre: null, order: [], correctShown: false, answerShown: [false, false, false, false], wagerShown: [false, false, false, false] });
  const freshTimer = (secs, on) => ({ secs, left: secs * 1000, ends: null, on, done: false });

  function newGame(names, settings) {
    return {
      v: VERSION, started: true, phase: "intro",
      teams: T4.map((i) => cleanName(names && names[i], i)),
      log: [], nextId: 1, undo: [], redo: [],
      used: {}, plays: {}, current: null,
      timer: freshTimer(30, false), final: freshFinal(),
      tie: { used: [], qid: null, revealed: false, winner: null, shared: false },
      settings: Object.assign(defaultSettings(), settings || {})
    };
  }
  function cleanName(n, i) { return String(n || "").replace(/\s+/g, " ").trim().slice(0, 24) || "Team " + (i + 1); }
  function rename(s, t, name) { s.teams[t] = cleanName(name, t); }

  /* ---------- scores ---------- */
  const active = (s) => s.log.filter((e) => !e.off);
  const scores = (s) => { const r = [0, 0, 0, 0]; for (const e of active(s)) if (e.t !== null) r[e.t] += e.d; return r; };
  function ranking(sc) {
    return T4.map((t) => ({ t, score: sc[t], rank: 1 + sc.filter((x) => x > sc[t]).length })).sort((a, b) => a.rank - b.rank || a.t - b.t);
  }
  function add(s, e) {
    const entry = Object.assign({ id: s.nextId++, at: Date.now(), t: null, d: 0, off: false }, e);
    if (entry.t !== null) entry.before = scores(s)[entry.t];
    s.log.push(entry); s.undo.push({ op: "add", ids: [entry.id] }); s.redo = [];
    afterScore(s); return entry;
  }
  function reverse(s, ids) {
    const hit = s.log.filter((e) => ids.includes(e.id) && !e.off);
    if (!hit.length) return;
    hit.forEach((e) => { e.off = true; });
    s.undo.push({ op: "off", ids: hit.map((e) => e.id) }); s.redo = [];
    afterScore(s);
  }
  function step(s, from, to, isUndo) {
    const o = s[from].pop(); if (!o) return false;
    s.log.forEach((e) => { if (o.ids.includes(e.id)) e.off = (o.op === "add") === isUndo; });
    s[to].push(o); afterScore(s); return true;
  }
  const undo = (s) => step(s, "undo", "redo", true);
  const redo = (s) => step(s, "redo", "undo", false);

  function afterScore(s) {
    const f = s.final, sc = scores(s);
    if (f.stage === "wagers") T4.forEach((t) => { if (f.locked[t] && Number(f.wagers[t]) > Math.max(0, sc[t])) f.locked[t] = false; });
    const top = winners(s);
    if (s.tie.winner !== null && !top.includes(s.tie.winner)) s.tie.winner = null;
    if (top.length < 2) s.tie.shared = false;
  }
  function adjust(s, t, amount) {
    if (!/^[+-]?\d{1,7}$/.test(String(amount).trim()) || Number(amount) === 0) fail("Enter a whole number other than zero.");
    return add(s, { kind: "manual", t, d: Number(amount) });
  }

  /* ---------- board ---------- */
  const roundOf = (s) => (s.phase === "board1" ? 1 : s.phase === "board2" ? 2 : 0);
  const ids = (r) => BANK.categories.flatMap((c) => BANK["round" + r][c.id].map((q) => q.id));
  const remaining = (s, r) => ids(r).filter((id) => !s.used[id]).length;

  function open(s, id) {
    const r = roundOf(s), q = Q[id];
    if (!r || !q || q.round !== r) fail("That question is not on this board.");
    if (s.current) fail("Finish the open question first.");
    if (s.used[id]) fail("That question has been used. Restore it to play it again.");
    s.current = { id, revealed: false, selected: null };
    s.timer = freshTimer(s.settings.secs, s.settings.timerOn);
  }
  const marks = (s, id) => active(s).filter((e) => e.q === id && e.play === (s.plays[id] || 0));
  function award(s, t, correct) {
    const c = s.current || fail("Open a question first."), m = marks(s, c.id), q = Q[c.id];
    if (m.some((e) => e.kind === "right")) fail("A correct answer has already been scored for this question.");
    if (m.some((e) => e.t === t)) fail(s.teams[t] + " has already answered this question.");
    m.filter((e) => e.kind === "none").forEach((e) => { e.off = true; });
    add(s, { kind: correct ? "right" : "wrong", t, d: correct ? q.value : -q.value, q: c.id, play: s.plays[c.id] || 0 });
    c.selected = null; if (correct) pause(s, Date.now());
  }
  function unanswered(s) {
    const c = s.current || fail("Open a question first.");
    if (marks(s, c.id).some((e) => e.kind === "right" || e.kind === "none")) fail("This question already has a result.");
    add(s, { kind: "none", q: c.id, play: s.plays[c.id] || 0 }); pause(s, Date.now());
  }
  function select(s, t) { if (s.current) s.current.selected = s.current.selected === t ? null : t; }
  function reveal(s) { if (s.current) { s.current.revealed = true; pause(s, Date.now()); } }
  const touched = (s) => !!s.current && (s.current.revealed || marks(s, s.current.id).length > 0);
  function close(s, markUsed) {
    if (!s.current) return;
    if (markUsed) s.used[s.current.id] = true;
    s.current = null; s.timer.ends = null; s.timer.on = false;
    const r = roundOf(s);
    if (markUsed && r && remaining(s, r) === 0) s.phase = r === 1 ? "trans2" : "transF";
  }
  function restore(s, id, keepPoints) {
    if (!s.used[id]) return;
    const m = marks(s, id).map((e) => e.id);
    if (!keepPoints) reverse(s, m);
    delete s.used[id]; s.plays[id] = (s.plays[id] || 0) + 1;
  }
  function outcome(s, id) {
    const m = marks(s, id), r = m.find((e) => e.kind === "right");
    return r ? { res: "right", t: r.t } : { res: m.some((e) => e.kind === "wrong") ? "wrong" : "none", t: null };
  }

  /* ---------- moving between rounds; scores are never touched ---------- */
  const PATH = { intro: ["board1"], board1: ["trans2"], trans2: ["board2", "board1"], board2: ["transF", "board1"], transF: ["final", "board2"], final: ["winner", "transF"], winner: ["final"] };
  function go(s, phase) {
    if (!(PATH[s.phase] || []).includes(phase)) fail("The game cannot move there from here.");
    if (s.phase === "final" && phase === "transF" && !["pick", "category", "wagers"].includes(s.final.stage)) fail("The final question has already been shown.");
    if (s.phase === "final" && phase === "winner" && !T4.every((t) => finalMark(s, t))) fail("Mark all four final answers first.");
    s.current = null; s.timer.ends = null; s.timer.on = false; s.phase = phase;
  }

  /* ---------- timer ---------- */
  const left = (t, now) => Math.max(0, t.ends === null ? t.left : t.ends - now);
  function start(s, now) { const t = s.timer; if (t.ends === null && t.left > 0) { t.ends = now + t.left; t.done = false; t.on = true; } }
  function pause(s, now) { const t = s.timer; if (t.ends !== null) { t.left = left(t, now); t.ends = null; } }
  function resetTimer(s) { const t = s.timer; Object.assign(t, freshTimer(t.secs, true)); }
  function setSecs(s, n) { s.timer = freshTimer(n, true); if (s.phase !== "final") s.settings.secs = n; }
  function extend(s, n) { const t = s.timer; if (t.ends !== null) t.ends += n * 1000; else t.left += n * 1000; t.done = false; t.on = true; }
  function expire(s, now) { const t = s.timer; if (t.ends !== null && t.ends <= now) { t.ends = null; t.left = 0; t.done = true; return true; } return false; }

  /* ---------- final round ---------- */
  const maxWager = (s, t) => Math.max(0, scores(s)[t]);
  const finalMark = (s, t) => active(s).find((e) => e.t === t && (e.kind === "fright" || e.kind === "fwrong"));
  function need(s, stage) { if (s.phase !== "final" || s.final.stage !== stage) fail("That step is not available now."); }
  function pickFinal(s, id) {
    if (!Q[id] || Q[id].round !== 3) fail("Choose a final question.");
    if (!["pick", "category", "wagers"].includes(s.final.stage) || (s.phase === "final" && s.final.stage !== "pick")) fail("The final category has already been shown.");
    s.final.qid = id;
  }
  function showCategory(s) { need(s, "pick"); if (!s.final.qid) fail("Choose the final question first."); s.final.stage = "category"; }
  function openWagers(s) { need(s, "category"); s.final.stage = "wagers"; }
  function lockWager(s, t, value) {
    need(s, "wagers");
    const v = String(value).trim(), max = maxWager(s, t);
    if (s.final.locked[t]) fail(s.teams[t] + "’s wager is already locked.");
    if (!/^\d+$/.test(v)) fail("Enter a whole number from 0 to " + max + ".");
    if (Number(v) > max) fail(s.teams[t] + " can wager " + max + " at most.");
    s.final.wagers[t] = String(Number(v)); s.final.locked[t] = true;
  }
  function unlockWager(s, t) { need(s, "wagers"); s.final.locked[t] = false; }
  function showFinalQuestion(s) {
    need(s, "wagers");
    if (!s.final.locked.every(Boolean)) fail("Lock all four wagers first.");
    const sc = scores(s);
    s.final.pre = sc; s.final.order = T4.slice().sort((a, b) => sc[a] - sc[b] || a - b);
    s.final.stage = "question"; s.timer = freshTimer(60, true);
  }
  function toReveal(s) { need(s, "question"); pause(s, Date.now()); s.timer.on = false; s.final.stage = "reveal"; }
  function showCorrect(s) { need(s, "reveal"); s.final.correctShown = true; }
  const finalTurn = (s) => { const t = s.final.order.find((x) => !finalMark(s, x)); return t === undefined ? null : t; };
  function showTeam(s, t, what) {
    need(s, "reveal");
    if (!s.final.correctShown) fail("Reveal the correct answer first.");
    if (finalTurn(s) !== t) fail("Reveal the teams in order.");
    if (what === "wager" && !s.final.answerShown[t]) fail("Show the team’s answer first.");
    s.final[what === "wager" ? "wagerShown" : "answerShown"][t] = true;
  }
  function markFinal(s, t, correct) {
    need(s, "reveal");
    if (finalMark(s, t)) fail(s.teams[t] + "’s wager has already been applied.");
    if (!s.final.wagerShown[t]) fail("Show the wager first.");
    const w = Number(s.final.wagers[t]);
    add(s, { kind: correct ? "fright" : "fwrong", t, d: correct ? w : (w ? -w : 0), q: s.final.qid });
  }

  /* ---------- winner and tie-breaker ---------- */
  const winners = (s) => { const sc = scores(s), m = Math.max.apply(null, sc); return T4.filter((t) => sc[t] === m); };
  function champion(s) { const w = winners(s); return w.length === 1 ? w[0] : s.tie.winner; }
  const tieLeft = (s) => BANK.tiebreakers.filter((q) => !s.tie.used.includes(q.id));
  function openTie(s, id) {
    if (s.phase !== "winner" || winners(s).length < 2) fail("There is no tie to break.");
    if (s.tie.qid) fail("Finish the open tie-breaker first.");
    const q = tieLeft(s).find((x) => !id || x.id === id) || fail("There are no unused tie-breakers left.");
    s.tie.qid = q.id; s.tie.revealed = false; s.tie.used.push(q.id); s.tie.shared = false;
  }
  function endTie(s, t) {
    if (!s.tie.qid) fail("Open a tie-breaker first.");
    if (t !== null && !winners(s).includes(t)) fail("Only a tied team can win the tie-breaker.");
    s.tie.winner = t; s.tie.qid = null; s.tie.revealed = false;
  }

  /* ---------- what the audience may see ----------
   * Only this object is ever sent to the audience window. Anything secret is simply left out. */
  function view(s) {
    if (!s || !s.started) return { phase: "home" };
    const sc = scores(s), cat = (id) => { const c = BANK.categories.find((x) => x.id === id); return { name: c.name, short: c.short, te: c.te || "" }; };
    const v = { phase: s.phase, teams: s.teams.map((name, t) => ({ name, score: sc[t] })), ranks: ranking(sc) };
    const r = roundOf(s);
    const tm = s.timer; if (tm.on) v.timer = { secs: tm.secs, left: tm.left, ends: tm.ends, done: tm.done };
    const revealed = (q) => ({ text: q.answer });
    if (r) {
      v.round = r; v.remaining = remaining(s, r);
      v.board = BANK.categories.map((c) => ({ cat: cat(c.id), tiles: BANK["round" + r][c.id].map((q) => { const u = !!s.used[q.id]; return { id: q.id, value: q.value, used: u, out: u ? outcome(s, q.id) : null }; }) }));
      if (s.current) {
        const q = Q[s.current.id];
        v.question = { id: q.id, cat: cat(q.cat), value: q.value, clue: q.clue, selected: s.current.selected, marks: marks(s, q.id).map((e) => ({ t: e.t, kind: e.kind })) };
        if (s.current.revealed) v.question.answer = revealed(q);
      }
    }
    if (s.phase === "final") {
      const f = s.final, q = Q[f.qid], o = v.final = { stage: f.stage };
      if (f.stage !== "pick") o.cat = cat(q.cat);
      if (f.stage === "wagers") o.locked = f.locked.slice();
      if (f.stage === "question" || f.stage === "reveal") o.clue = q.clue;
      if (f.stage === "reveal") {
        if (f.correctShown) o.answer = revealed(q);
        o.turn = finalTurn(s);
        o.rows = f.order.map((t) => { const m = finalMark(s, t); return { t, answer: f.answerShown[t] ? f.answers[t].trim() || "(no answer written)" : null, wager: f.wagerShown[t] ? Number(f.wagers[t]) : null, res: m ? m.kind : null }; });
      }
    }
    if (s.phase === "winner") {
      v.winners = winners(s); v.champion = champion(s); v.shared = s.tie.shared; v.tieWon = v.winners.length > 1 && v.champion !== null;
      if (v.tieWon) v.ranks = v.ranks.map((r) => (r.rank === 1 && r.t !== v.champion ? { t: r.t, score: r.score, rank: 2 } : r)).sort((a, b) => a.rank - b.rank || a.t - b.t);
      if (s.tie.qid) { const q = Q[s.tie.qid]; v.tie = { cat: cat(q.cat), clue: q.clue }; if (s.tie.revealed) v.tie.answer = revealed(q); }
    }
    return v;
  }

  function valid(s) { return !!s && s.v === VERSION && s.started === true && Array.isArray(s.teams) && s.teams.length === 4 && Array.isArray(s.log) && !!s.final && !!s.settings && !!s.timer && (!s.current || !!Q[s.current.id]) && (!s.final.qid || !!Q[s.final.qid]); }

  root.Engine = { newGame, defaultSettings, rename, scores, ranking, adjust, reverse, undo, redo, ids, remaining, roundOf, open, marks, award, unanswered, select, reveal, touched, close, restore, outcome, go,
    left, start, pause, resetTimer, setSecs, extend, expire, maxWager, finalMark, finalTurn, pickFinal, showCategory, openWagers, lockWager, unlockWager, showFinalQuestion, toReveal, showCorrect, showTeam, markFinal,
    winners, champion, tieLeft, openTie, endTie, view, valid };
})(typeof window !== "undefined" ? window : globalThis);
