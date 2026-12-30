/* Checks the question bank and every game rule. Run with tests/run.sh (needs macOS, or Node.js). */
const B = QUESTION_BANK, E = Engine; let pass = 0, bad = 0;
const say = typeof print === "function" ? print : console.log;
function ok(c, m) { if (c) pass++; else { bad++; say("FAIL: " + m); } }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + " (got " + JSON.stringify(a) + ", expected " + JSON.stringify(b) + ")"); }
function no(f, m) { try { f(); ok(false, m + ": was allowed"); } catch (e) { ok(true); } }

/* question bank */
const all = Object.values(B.byId), reg = all.filter((q) => q.round < 3);
eq(B.categories.length, 6, "six categories"); eq(reg.length, 60, "60 regular questions");
for (const r of [1, 2]) for (const c of B.categories) eq(B["round" + r][c.id].map((q) => q.value), r === 1 ? [100, 200, 300, 400, 500] : [200, 400, 600, 800, 1000], "values " + r + c.id);
eq(all.filter((q) => q.round === 3).length, 6, "six finals"); ok(B.tiebreakers.length >= 5, "five or more tie-breakers");
eq(new Set(all.map((q) => q.clue)).size, all.length, "clues unique"); 
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\u0c00-\u0c7f]/g, "");
eq(new Set(reg.map((q) => norm(q.answer))).size, 60, "regular answers unique");
for (const q of all) {
  ok(q.clue.length > 25 && q.answer && q.explain.length > 25 && Array.isArray(q.accept) && q.cat, "complete: " + q.id);
  ok(!/TODO|placeholder|lorem/i.test(JSON.stringify(q)), "no placeholder: " + q.id);
  ok(!/\bA\)|\(a\)|which of the following/i.test(q.clue), "not multiple choice: " + q.id);
  ok(q.sources.every((s) => s[0] && (s[1] === "" || /^https:\/\//.test(s[1]))) && (q.cat === "bra" || q.sources.some((s) => s[1])), "source link: " + q.id);
}
/* Brain Busters: work every sum out again */
const sums = { "r1-bra-100": 100 - 4 * 15, "r1-bra-200": Math.ceil(20 / 3), "r1-bra-300": 48 / 2 - 9, "r1-bra-500": 2000 * 0.75 - 200, "r2-bra-200": 6 * 6 + 5 * 4 + 13, "r2-bra-400": 12 * 5 + (20 - 12),
  "r2-bra-600": 240 / 8 * 3, "r2-bra-800": (60 * 2 + 80 * 3) / 5, "r2-bra-1000": 90 / 3 * 2 * 5, "tie-5": 180 * 5 };
for (const id in sums) eq(Number(B.byId[id].answer.replace(/[^0-9]/g, "")), sums[id], "sum " + id);
const mins = 9 * 60 + 40 + 5 * 60 + 35; eq(B.byId["r1-bra-400"].answer, (Math.floor(mins / 60) - 12) + ":" + mins % 60 + " p.m.", "train time");
eq([...Array(200).keys()].filter((x) => x && x / 2 * 2 / 3 === 10), [parseInt(B.byId["final-bra"].answer)], "mango final has one answer");
eq(all.filter((q) => q.cat === "bra").length, 12, "12 Brain Busters");

/* a full game */
let s = E.newGame(["A", " ", "Cee", "Dee"]);
eq(s.teams, ["A", "Team 2", "Cee", "Dee"], "names"); eq(E.scores(s), [0, 0, 0, 0], "zero start");
no(() => E.open(s, "r1-tel-100"), "opening before the round begins"); E.go(s, "board1");
no(() => E.open(s, "r2-tel-200"), "round 2 tile on round 1 board");
E.open(s, "r1-tel-100"); no(() => E.open(s, "r1-tel-200"), "two open questions");
ok(!JSON.stringify(E.view(s)).includes("సూర్యుడు"), "answer hidden before reveal");
E.award(s, 0, false); eq(E.scores(s)[0], -100, "negative score"); no(() => E.award(s, 0, true), "same team twice");
E.award(s, 1, true); eq(E.scores(s), [-100, 100, 0, 0], "second team scores"); no(() => E.award(s, 2, true), "second correct answer"); no(() => E.award(s, 1, true), "double award"); no(() => E.unanswered(s), "unanswered after correct");
E.undo(s); eq(E.scores(s), [-100, 0, 0, 0], "undo"); E.redo(s); eq(E.scores(s), [-100, 100, 0, 0], "redo");
E.undo(s); E.award(s, 2, true); ok(!E.redo(s), "a new score clears redo"); eq(E.scores(s), [-100, 0, 100, 0], "after new branch");
E.reverse(s, [E.marks(s, "r1-tel-100").find((e) => e.t === 2).id]); E.award(s, 1, true); eq(E.scores(s), [-100, 100, 0, 0], "taken back and re-scored");
E.undo(s); E.undo(s); eq(E.scores(s), [-100, 0, 100, 0], "undo of a reversal"); E.redo(s); E.redo(s); eq(E.scores(s), [-100, 100, 0, 0], "redo of a reversal");
E.reveal(s); ok(JSON.stringify(E.view(s)).includes("సూర్యుడు"), "answer shown after reveal"); ok(!JSON.stringify(E.view(s)).includes("explain"), "explanation stays private");
E.close(s, true); eq(E.remaining(s, 1), 29, "29 left"); no(() => E.open(s, "r1-tel-100"), "used question"); eq(E.outcome(s, "r1-tel-100"), { res: "right", t: 1 }, "tile outcome");
E.restore(s, "r1-tel-100"); eq(E.scores(s), [0, 0, 0, 0], "restore reverses points"); eq(E.remaining(s, 1), 30, "restored");
E.open(s, "r1-tel-100"); E.award(s, 0, true); E.close(s, true); E.restore(s, "r1-tel-100", true); eq(E.scores(s)[0], 100, "restore keeping points"); E.open(s, "r1-tel-100"); E.award(s, 1, true); E.close(s, true); eq(E.scores(s), [100, 100, 0, 0], "replayed");
E.open(s, "r1-tel-200"); E.unanswered(s); eq(E.scores(s), [100, 100, 0, 0], "unanswered changes nothing"); E.award(s, 3, true); eq(E.scores(s)[3], 200, "answer after unanswered"); E.close(s, true);
E.open(s, "r1-tel-300"); ok(!E.touched(s), "untouched"); E.close(s, false); eq(E.remaining(s, 1), 28, "left on board");
E.adjust(s, 3, "-250"); eq(E.scores(s)[3], -50, "manual change"); E.undo(s); eq(E.scores(s)[3], 200, "undo manual"); for (const x of ["", "abc", "1.5", 0]) no(() => E.adjust(s, 0, x), "bad amount " + x);
/* timer */
E.open(s, "r1-cul-100"); E.setSecs(s, 15); E.start(s, 1000); eq(E.left(s.timer, 6000), 10000, "running"); E.pause(s, 6000); eq(E.left(s.timer, 99999), 10000, "paused"); E.start(s, 20000); E.extend(s, 15); eq(E.left(s.timer, 20000), 25000, "extended"); ok(!E.expire(s, 30000), "not yet"); ok(E.expire(s, 45000), "expired"); E.resetTimer(s); eq(s.timer.left, 15000, "reset"); E.close(s, true);
for (const id of E.ids(1)) if (!s.used[id]) { eq(s.phase, "board1", "still round 1"); E.open(s, id); E.award(s, 0, true); E.close(s, true); }
eq(s.phase, "trans2", "moves to Double Jeopardy by itself"); let sc = E.scores(s); E.go(s, "board2"); eq(E.scores(s), sc, "scores carry over");
s = JSON.parse(JSON.stringify(s)); ok(E.valid(s), "saved game loads"); eq(E.scores(s), sc, "saved scores"); eq(E.undo(s), true, "undo survives a refresh"); E.redo(s);
for (const id of E.ids(2)) { E.open(s, id); ok(!JSON.stringify(E.view(s)).includes(JSON.stringify(B.byId[id].answer).slice(1, -1)), "hidden: " + id); E.award(s, 1, id.endsWith("tel-1000") ? false : true); E.close(s, true); }
eq(s.phase, "transF", "moves to Final by itself");

/* skipping ahead, then the final round */
s = E.newGame(["A", "B", "C", "D"]); E.go(s, "board1"); E.adjust(s, 0, 1000); E.adjust(s, 1, 500); E.adjust(s, 2, -300); E.go(s, "trans2"); E.go(s, "board2"); E.go(s, "transF"); E.go(s, "final"); eq(E.scores(s), [1000, 500, -300, 0], "early advance keeps scores");
no(() => E.showCategory(s), "no question chosen"); E.pickFinal(s, "final-myt"); ok(!JSON.stringify(E.view(s)).includes("Mythology"), "category hidden"); E.showCategory(s); ok(JSON.stringify(E.view(s)).includes("Mythology"), "category shown"); no(() => E.pickFinal(s, "final-geo"), "late change"); E.openWagers(s);
for (const x of ["-1", "1001", "2.5", "", "abc", "1e3"]) no(() => E.lockWager(s, 0, x), "bad wager " + x); no(() => E.lockWager(s, 2, "1"), "negative team wager"); no(() => E.showFinalQuestion(s), "question before wagers");
E.lockWager(s, 0, "1000"); E.lockWager(s, 1, "437"); E.lockWager(s, 2, "0"); no(() => E.showFinalQuestion(s), "three of four"); E.lockWager(s, 3, 0); no(() => E.lockWager(s, 0, "5"), "locked");
let v = JSON.stringify(E.view(s)); ok(!v.includes("437") && !v.includes("Dashavatara"), "wagers and question hidden"); E.unlockWager(s, 0); E.lockWager(s, 0, "900"); E.unlockWager(s, 0); E.lockWager(s, 0, "1000");
E.adjust(s, 0, -100); eq(s.final.locked[0], false, "too-large wager unlocks"); E.undo(s); E.lockWager(s, 0, "1000");
E.showFinalQuestion(s); eq(s.timer.secs, 60, "60 seconds"); eq(s.final.order, [2, 3, 1, 0], "lowest score first"); s.final.answers = ["xyzzy", "plugh", "", "q"]; v = JSON.stringify(E.view(s)); ok(v.includes("Dashavatara") && !v.includes("437") && !v.includes("xyzzy") && !v.includes("Narasimha"), "answers and wagers hidden"); no(() => E.unlockWager(s, 0), "late wager change"); no(() => E.go(s, "transF"), "leaving after question");
E.toReveal(s); no(() => E.showTeam(s, 2, "answer"), "before correct answer"); E.showCorrect(s); no(() => E.showTeam(s, 0, "answer"), "out of order"); no(() => E.showTeam(s, 2, "wager"), "wager first"); no(() => E.markFinal(s, 2, true), "mark first"); no(() => E.go(s, "winner"), "early winner");
for (const t of [2, 3, 1, 0]) { E.showTeam(s, t, "answer"); ok(!E.view(s).final.rows.some((r) => r.t === t && r.wager !== null), "wager still hidden"); E.showTeam(s, t, "wager"); E.markFinal(s, t, t === 1); no(() => E.markFinal(s, t, true), "wager applied twice"); }
eq(E.scores(s), [0, 937, -300, 0], "final scores"); E.reverse(s, [E.finalMark(s, 0).id]); eq(E.finalTurn(s), 0, "correction reopens team"); E.markFinal(s, 0, true); eq(E.scores(s)[0], 2000, "corrected final"); E.go(s, "winner"); eq(E.champion(s), 0, "winner"); eq(E.view(s).ranks.map((r) => r.t), [0, 1, 3, 2], "ranking"); no(() => E.openTie(s), "no tie");
E.adjust(s, 1, 1063); eq(E.winners(s), [0, 1], "tie found"); eq(E.champion(s), null, "no champion yet"); E.openTie(s); no(() => E.endTie(s, 3), "untied team"); E.endTie(s, null); E.openTie(s); eq(s.tie.used.length, 2, "second tie-breaker"); E.endTie(s, 1); eq(E.champion(s), 1, "tie-break winner"); eq(E.scores(s)[1], 2000, "tie-break leaves scores"); E.adjust(s, 0, 1); eq(E.champion(s), 0, "later correction wins");
say(pass + " checks passed, " + bad + " failed"); if (bad) throw Error("Some checks failed");
