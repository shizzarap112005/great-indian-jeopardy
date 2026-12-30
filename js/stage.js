/* THE BIG SCREEN. Draws what everyone sees, for both the host and the audience window.
 * It works only from Engine.view(), which never contains hidden answers or wagers. */
(function (root) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => (n < 0 ? "−" : "") + Math.abs(n).toLocaleString("en-US");
  const para = (s) => esc(s).split(/\n\n+/).map((p) => "<p>" + p.replace(/\n/g, "<br>") + "</p>").join("");
  const lotus = '<svg class="lotus" viewBox="0 0 120 40" aria-hidden="true"><path d="M60 4c9 9 9 22 0 32-9-10-9-23 0-32zM60 36C46 35 38 27 37 13c12 3 20 11 23 23zM60 36c14-1 22-9 23-23-12 3-20 11-23 23zM60 36c-16 3-28-1-36-11 13-3 26 1 36 11zM60 36c16 3 28-1 36-11-13-3-26 1-36 11z"/><path class="line" d="M2 36h20M98 36h20"/></svg>';

  const skyline = `<svg class="skyline" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g class="far"><path d="M0 260V190q60-40 140-16t150-10 170 6 160-14 180 14 170-12 130 14 100-6v94z"/></g>
    <g class="mid">
      <path d="M95 260V150h12l6-26h10l6-24h10l6-24h10l5-20h30l5 20h10l6 24h10l6 24h10l6 26h12v110zM150 56q20-22 40 0zM166 40l4-16 4 16z"/>
      <path d="M430 260V120h14v-14h4V60q7-16 14 0v46h4v14h108v-14h4V60q7-16 14 0v46h4v14h14v140h-50v-50q-30-46-60 0v50z"/>
      <path d="M770 260v-70h34v-90h6l4-34 4 34h6v90h32q0-14 10-18v-8q-10-40 34-62l4-22 4 22q44 22 34 62v8q10 4 10 18h32v-90h6l4-34 4 34h6v90h34v70h-92v-34q-24-34-48 0v34z"/>
      <path d="M1090 260V110l8-6V74l6-6V40l8-14 8 14v28l6 6v30l8 6v150zM1060 260v-60h100v60z"/>
    </g>
    <path class="near" d="M0 260v-26q300-18 600-4t600-2v32z"/></svg>`;

  function hero() {
    return `<div class="hero"><div class="sun" aria-hidden="true"></div>${skyline}
      <div class="arch"><svg viewBox="0 0 600 420" preserveAspectRatio="none" aria-hidden="true"><path d="M20 420V170q0-34 34-40 6-44 54-48 14-40 66-38 34-36 126-38 92 2 126 38 52-2 66 38 48 4 54 48 34 6 34 40v250"/><path class="in" d="M38 420V180q0-26 32-32 6-42 52-46 14-36 62-34 32-32 116-34 84 2 116 34 48-2 62 34 46 4 52 46 32 6 32 32v240"/></svg>
      <h1><small>The Great Indian</small>Jeopardy</h1><p>Four teams, three rounds, one champion</p>${lotus}</div></div>`;
  }

  const timerHTML = (v, big) => v.timer ? `<div class="timer${big ? " big" : ""}" data-timer role="timer" aria-label="Time left"><span class="bar"><i></i></span><b>${Math.ceil(Engine.left(v.timer, Date.now()) / 1000)}</b><em></em></div>` : "";
  const answerHTML = (a) => a ? `<div class="answer"><h3>Answer</h3><div>${para(a.text)}</div></div>` : "";
  const ranks = (v) => `<ol class="ranks">${v.ranks.map((r) => `<li class="${r.rank === 1 ? "first" : ""}"><span class="place">${r.rank}</span><span class="who">${esc(v.teams[r.t].name)}</span><span class="pts">${num(r.score)}</span></li>`).join("")}</ol>`;

  function board(v, host) {
    return `<div class="board" role="group" aria-label="Game board">${v.board.map((c, ci) => `<section class="col"><h2><span>${esc(c.cat.short)}</span>${c.cat.te ? `<small lang="te">${esc(c.cat.te)}</small>` : ""}</h2>${c.tiles.map((t, ri) => {
      if (t.used) {
        const o = t.out, txt = o.res === "right" ? "✓ " + v.teams[o.t].name : o.res === "wrong" ? "✗ Missed" : "No answer";
        return host ? `<button class="tile used" data-a="usedTile" data-v="${t.id}" data-k="${t.id}" data-pos="${ci},${ri}" aria-label="${esc(c.cat.short)} ${t.value}, used. ${esc(txt)}. Open restore options"><span>${esc(txt)}</span></button>` : `<div class="tile used"><span>${esc(txt)}</span></div>`;
      }
      return host ? `<button class="tile" data-a="open" data-v="${t.id}" data-k="${t.id}" data-pos="${ci},${ri}" aria-label="${esc(c.cat.short)} for ${t.value}">${t.value}</button>` : `<div class="tile">${t.value}</div>`;
    }).join("")}</section>`).join("")}</div>`;
  }

  function question(q, v, label, big) {
    return `<article class="clue-card${q.answer ? " answered" : ""}"><header><h2>${esc(q.cat.name)}${q.cat.te ? ` <span lang="te">${esc(q.cat.te)}</span>` : ""}</h2><strong>${label}</strong></header>
      <div class="clue" data-fit><div>${para(q.clue)}</div></div>${answerHTML(q.answer)}${timerHTML(v, big)}</article>`;
  }

  function splash(kind, title, text, v, extra) {
    return `<div class="splash ${kind}"><div class="sun" aria-hidden="true"></div><div class="inner">${lotus}<h1>${title}</h1><p>${text}</p>${extra || ""}</div></div>`;
  }
  const leader = (v) => { const top = v.ranks.filter((r) => r.rank === 1); return top.length === 4 ? "All four teams are level." : top.length > 1 ? top.map((r) => esc(v.teams[r.t].name)).join(" and ") + " share the lead." : `<b>${esc(v.teams[top[0].t].name)}</b> leads with ${num(top[0].score)}.`; };

  function final(v) {
    const f = v.final;
    if (f.stage === "pick") return splash("final", "Final Jeopardy", "One question. Everything to play for.", v);
    if (f.stage === "category") return splash("final", "Final Jeopardy", "The category is", v, `<div class="finalcat">${esc(f.cat.name)}${f.cat.te ? `<small lang="te">${esc(f.cat.te)}</small>` : ""}</div>`);
    if (f.stage === "wagers") return splash("final", esc(f.cat.name), "Teams, write down your wagers. Risk any amount, from zero to all of your points.", v,
      `<ul class="locks">${v.teams.map((t, i) => `<li class="${f.locked[i] ? "on" : ""}"><b>${esc(t.name)}</b><span>${f.locked[i] ? "✓ Wager locked" : "Deciding…"}</span></li>`).join("")}</ul>`);
    if (f.stage === "question") return question({ cat: f.cat, clue: f.clue }, v, "Final Jeopardy", true);
    return `<div class="reveal"><article class="clue-card small"><header><h2>${esc(f.cat.name)}</h2><strong>Final Jeopardy</strong></header><div class="clue" data-fit><div>${para(f.clue)}</div></div>${answerHTML(f.answer)}</article>
      <ol class="rows">${f.rows.map((r) => `<li class="${r.res === "fright" ? "right" : r.res === "fwrong" ? "wrong" : f.turn === r.t && f.answer ? "turn" : ""}"><b>${esc(v.teams[r.t].name)}</b>
        <span class="ans">${r.answer === null ? "Answer hidden" : esc(r.answer)}</span><span class="wag">${r.wager === null ? "Wager hidden" : "Wager " + num(r.wager)}</span>
        <span class="res">${r.res === "fright" ? "✓ Correct +" + num(r.wager) : r.res === "fwrong" ? "✗ Incorrect −" + num(r.wager) : ""}</span></li>`).join("")}</ol></div>`;
  }

  function winner(v) {
    if (v.tie) return question(v.tie, v, "Sudden death");
    const names = (l) => l.map((t) => esc(v.teams[t].name)).join(" &amp; ");
    const done = v.champion !== null || v.shared;
    return `<div class="splash win"><div class="sun" aria-hidden="true"></div><div class="inner">${lotus}
      <p>${done ? (v.shared ? "Joint champions" : "The champion of The Great Indian Jeopardy") : "It’s a tie at the top!"}</p>
      <h1 class="champ">${done ? (v.shared ? names(v.winners) : names([v.champion])) : names(v.winners)}</h1>
      <p class="final-score">${num(v.ranks[0].score)} points${v.tieWon ? ", won in sudden death" : ""}</p>${ranks(v)}</div></div>`;
  }

  /* Returns the drawing plus a key; when the key changes, the new screen animates in. */
  function draw(v, host) {
    switch (v.phase) {
      case "home": return { key: "home", html: hero() };
      case "intro": return { key: "intro", html: splash("one", "Jeopardy", "Six categories. Five questions each. Thirty chances to score.", v, `<ul class="cats">${QUESTION_BANK.categories.map((c) => `<li>${esc(c.short)}</li>`).join("")}</ul>`) };
      case "trans2": return { key: "trans2", html: splash("two", "Double Jeopardy", "Point values are doubled, and the questions are harder. " + leader(v), v, ranks(v)) };
      case "transF": return { key: "transF", html: splash("final", "Final Jeopardy", "One last question, and every team can risk it all. " + leader(v), v, ranks(v)) };
      case "final": return { key: "final-" + v.final.stage, html: final(v) };
      case "winner": return { key: "win" + v.champion + v.shared + !!v.tie, html: winner(v) };
      default: return v.question
        ? { key: v.question.id, html: question(v.question, v, (v.round === 1 ? "Jeopardy" : "Double Jeopardy") + " · " + v.question.value + " points") }
        : { key: "board" + v.round, html: board(v, host) };
    }
  }

  /* Makes long clues smaller, and short clues larger, so each one fills its space. */
  function fit() {
    document.querySelectorAll("[data-fit]").forEach((box) => {
      const el = box.firstElementChild; let lo = 17, hi = Math.min(88, Math.max(26, innerWidth * 0.05));
      for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; el.style.fontSize = m + "px"; if (box.scrollHeight <= box.clientHeight && box.scrollWidth <= box.clientWidth) lo = m; else hi = m; }
      el.style.fontSize = Math.floor(lo) + "px";
    });
  }
  function tick(v) {
    const el = document.querySelector("[data-timer]"); if (!el || !v || !v.timer) return;
    const ms = Engine.left(v.timer, Date.now()), n = Math.ceil(ms / 1000);
    const state = v.timer.done || ms === 0 ? "Time’s up!" : v.timer.ends === null ? (ms === v.timer.secs * 1000 ? "Ready" : "Paused") : "";
    el.querySelector("b").textContent = n; el.querySelector("em").textContent = state;
    el.querySelector("i").style.transform = "scaleX(" + Math.min(1, ms / (v.timer.secs * 1000)) + ")";
    el.classList.toggle("low", n <= 5);
  }

  let bits = [], raf = 0;
  function confetti(on) {
    const c = document.getElementById("confetti"), g = c.getContext("2d");
    if (!on) { bits = []; cancelAnimationFrame(raf); raf = 0; c.width = 0; return; }
    if (raf || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    c.width = innerWidth; c.height = innerHeight;
    const col = ["#ffd766", "#ff8a1e", "#ffffff", "#2fbf71", "#e8408a", "#5aa2ff"], until = Date.now() + 14000;
    const make = (top) => ({ x: Math.random() * c.width, y: top ? -20 : -Math.random() * c.height, r: 5 + Math.random() * 7, s: 1.6 + Math.random() * 3, a: Math.random() * 6, w: 0.03 + Math.random() * 0.1, c: col[Math.floor(Math.random() * col.length)] });
    bits = Array.from({ length: Math.min(220, c.width / 6) }, () => make());
    (function frame() {
      g.clearRect(0, 0, c.width, c.height);
      bits = bits.filter((b) => b.y < c.height + 20 || Date.now() < until);
      bits.forEach((b, i) => { if (b.y > c.height + 20) bits[i] = b = make(true); b.y += b.s; b.a += b.w; b.x += Math.sin(b.a) * 1.2; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-b.r / 2, -b.r / 3, b.r, b.r * 0.66 * Math.abs(Math.cos(b.a)) + 1); g.restore(); });
      raf = bits.length ? requestAnimationFrame(frame) : 0;
    })();
  }
  root.Stage = { draw, fit, tick, confetti, esc, num, para };
})(window);
