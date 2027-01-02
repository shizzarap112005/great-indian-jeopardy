/* Plays a whole game by pressing the real buttons, with a live audience window beside it.
 * Start from a fresh title screen, load this file in the host page, then: await playTest() */
window.playTest = async function () {
  const $ = (s) => document.querySelector(s), k = (x) => $(`[data-k="${x}"]`), out = [], errs = []; let checks = 0;
  const ok = (c, m) => { checks++; if (!c) out.push(m); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  addEventListener("error", (e) => errs.push(e.message));
  const press = (x) => { const b = k(x); if (!b || b.disabled) { out.push("cannot press " + x); return; } b.click(); };
  const fr = document.createElement("iframe"); fr.src = "#audience"; fr.src = location.pathname + "?tv#audience"; fr.style.cssText = "position:fixed;left:-3000px;width:1920px;height:1080px"; document.body.append(fr); await new Promise((r) => (fr.onload = r)); await wait(300);
  const tv = () => fr.contentDocument, tvText = () => tv().body.innerText + tv().body.innerHTML, set = (id, v) => { const e = $("#" + id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); };
  const pts = () => [...document.querySelectorAll("#teams output")].map((o) => Number(o.textContent.replace("−", "-").replace(/,/g, ""))), tvPts = () => [...tv().querySelectorAll("#teams output")].map((o) => Number(o.textContent.replace("−", "-").replace(/,/g, "")));
  const plain = (q) => Stage.esc(q.answer);
  for (const n of [0, 1, 2, 3]) if ($("#name" + n)) $("#name" + n).value = "Team " + "ABCD"[n];
  press("new"); if (k("yes0")) press("yes0"); press("goboard1"); let want = [0, 0, 0, 0], clip = [];
  async function round(r) {
    const ids = Engine.ids(r); ok(document.querySelectorAll("button.tile").length === 30, "30 tiles in round " + r);
    for (let i = 0; i < ids.length; i++) {
      const q = QUESTION_BANK.byId[ids[i]], t = i % 4; press(ids[i]); await wait(12);
      ok($(".clue").innerText.replace(/\s/g, "") === q.clue.replace(/\s/g, ""), "clue shown " + q.id);
      ok(!$("#stage").innerHTML.includes(plain(q)) && !tvText().includes(plain(q)), "answer hidden " + q.id);
      ok(!tv().querySelector("#dock").innerHTML && !tv().querySelector("[data-a=award],[data-a=reveal]"), "no host controls on TV");
      if (i % 5 === 4) press("none"); else { press(`award${t},0`); press(`award${(t + 1) % 4},1`); want[t] -= q.value; want[(t + 1) % 4] += q.value; }
      press("reveal"); await wait(12); fr.contentWindow.Stage.fit();
      ok(tvText().includes(plain(q)), "answer shown on TV " + q.id);
      for (const [w, d] of [["host", document], ["tv", tv()]]) { const c = d.querySelector(".clue"); if (c.scrollHeight > c.clientHeight + 2) clip.push(w + " " + q.id + " " + c.firstElementChild.style.fontSize); }
      ok(JSON.stringify(pts()) === JSON.stringify(want) && JSON.stringify(tvPts()) === JSON.stringify(want), "scores after " + q.id + " " + pts() + " / " + tvPts());
      press("back"); await wait(5);
    }
  }
  await round(1); ok(/Double Jeopardy/.test($("#stage").innerText) && /Double Jeopardy/.test(tv().querySelector("#stage").innerText), "Double Jeopardy screen"); press("goboard2"); await round(2);
  ok(/Final Jeopardy/.test(tv().querySelector("#stage").innerText), "Final screen"); press("gofinal");
  const sel = k("pickFinal"); sel.value = "final-tel"; sel.dispatchEvent(new Event("change", { bubbles: true })); const fq = QUESTION_BANK.byId["final-tel"]; await wait(20); ok(!tvText().includes("Telugu Grammar"), "category hidden"); press("fshowCategory"); press("fopenWagers"); await wait(20);
  ok(k("fshowFinalQuestion").disabled, "question waits for wagers"); const p0 = pts(), w = p0.map((x) => Math.max(0, x)); 
  set("wager0", String(w[0] + 1)); press("lock0"); ok($("#wager0") && /at most/.test($("#toast").textContent), "too-large wager refused"); set("wager0", "abc"); press("lock0"); ok($("#wager0"), "text wager refused");
  w.forEach((x, i) => { set("wager" + i, String(x)); press("lock" + i); }); await wait(20); ok(!tvText().includes(Stage.esc(fq.clue.slice(0, 30))), "final question hidden");
  press("fshowFinalQuestion"); press("timer"); await wait(20); ok(tvText().includes(Stage.esc(fq.clue.slice(0, 30))) && /\b(59|60)\b/.test(tv().querySelector(".timer b").textContent), "final question and 60 s timer on TV"); press("extend15");
  [0, 1, 2, 3].forEach((i) => set("answer" + i, "SECRET" + i)); await wait(20); ok(!tvText().includes("SECRET"), "answers hidden"); press("ftoReveal"); press("fshowCorrect");
  for (let n = 0; n < 4; n++) { const t = Number($("[data-a=showTeam]").dataset.v[0]); press(`showTeam${t},answer`); await wait(12); ok(tvText().includes("SECRET" + t) && (tvText().match(/Wager hidden/g) || []).length >= 4 - n, "answer then wager"); press(`showTeam${t},wager`); press(`markFinal${t},${n % 2}`); }
  const exp = p0.map((x, i) => x); Engine.ranking(p0).slice().sort((a, b) => a.score - b.score || a.t - b.t).forEach((r, n) => { exp[r.t] += n % 2 ? w[r.t] : -w[r.t]; }); ok(JSON.stringify(pts()) === JSON.stringify(exp), "final scoring " + pts() + " vs " + exp);
  press("gowinner"); await wait(20); ok(tvText().includes("champion"), "winner on TV"); const top = Math.max(...exp), a = exp.indexOf(top), b = (a + 1) % 4;
  press("modalscores"); $("#amount" + b).value = String(top - exp[b]); press("plus" + b); press("close"); await wait(20); ok(/tie at the top/.test(tvText()), "tie announced"); press("openTie"); press("tieReveal"); press("tieWin" + b); await wait(20); ok(/sudden death/.test(tvText()) && tv().querySelector(".champ").textContent === "Team " + "ABCD"[b], "tie-break winner");
  fr.remove(); return { checks, failed: out, errors: errs, clippedClues: clip, scores: pts() };
};
