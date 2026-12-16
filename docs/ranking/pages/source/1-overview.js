// --- One duel ---
const ANSWERS = [["Much worse", "#e2703a"], ["Worse", "#f6bd9b"], ["Better", "#9dc8f7"], ["Much better", "#257de0"]];
figure("duel", {
  slides: {
    gap: { label: "Real gap", min: -600, max: 800, step: 10, value: 200, show: points },
    tau: { label: "Threshold τ", min: 50, max: 900, step: 10, value: 400, show: points },
  },
  draw(plot, s) {
    const box = slot(plot, "curve"), W = box.clientWidth, H = 272, low = -1400, high = 1400, bottom = H - 56;
    const X = (v) => ((v - low) / (high - low)) * W, f = (v) => { const p = sigmoid((v - s.gap) * BETA); return 4 * p * (1 - p); }, Y = (v) => bottom - v * (bottom - 34);
    const cuts = [low, -s.tau, 0, s.tau, high], upto = (v) => sigmoid((v - s.gap) * BETA), chance = ANSWERS.map((_, i) => (i === 3 ? 1 : upto(cuts[i + 1])) - (i === 0 ? 0 : upto(cuts[i])));
    let g = "";
    ANSWERS.forEach(([, color], i) => { const xs = range(0, 60).map((k) => cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / 60); g += `<path d="M${X(cuts[i])},${bottom} ${xs.map((v) => `L${X(v)},${Y(f(v))}`).join(" ")} L${X(cuts[i + 1])},${bottom}Z" fill="${color}"/>`; });
    for (const c of [-s.tau, 0, s.tau]) g += `<line x1="${X(c)}" x2="${X(c)}" y1="26" y2="${bottom}" stroke="#fff" stroke-width="2"/>`;
    g += `<line x1="0" x2="${W}" y1="${bottom}" y2="${bottom}" stroke="#191919"/><line x1="${X(s.gap)}" x2="${X(s.gap)}" y1="22" y2="${bottom}" stroke="#191919" stroke-width="1.5"/><text class="ink" x="${X(s.gap)}" y="15" text-anchor="middle">real gap</text>`;
    for (const v of [-1000, -500, 0, 500, 1000]) g += `<text x="${X(v)}" y="${H - 36}" text-anchor="middle">${v}</text>`;
    g += `<text class="title" x="${W}" y="${H - 8}" text-anchor="end">gap felt, in points</text><text class="title" x="0" y="15">likelihood</text>`;
    box.innerHTML = `<svg height="${H}" role="img" aria-label="Density of the gap felt">${g}</svg>`;
    legend(slot(plot, "key"), ANSWERS.map(([name, color], i) => ({ name: `${name}, ${pct(100 * chance[i])}`, color })), null, true);
    tiles(plot, [[pct(100 * (chance[2] + chance[3])), "prefer the first track"], [pct(100 * (chance[0] + chance[3])), "of the answers are strong"]]);
  },
});

// --- A ranking being built: the simulation of backend/simulations/regimes.py, reduced to two readings ---
function playlist(seed, marked, strong, size = 50) {
  let a = seed >>> 0;
  const random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const [mean, sd, low, high] = marked ? [1600, 530, 10, 3200] : [1000, 200, 400, 1600];
  const draw = () => { const v = mean + sd * normal(); return v < low || v > high ? draw() : v; };
  const hidden = Array.from({ length: size }, draw), played = Array(size).fill(0), elo = Array(size).fill(0), eloPlayed = Array(size).fill(0), eloMet = elo.map(() => ({}));
  const skill = Array(size).fill(0), doubt = Array(size).fill(1 / (300 * BETA) ** -2), met = skill.map(() => []), duels = [];
  let prior = 1 / (300 * BETA) ** 2, tau = 400 * BETA;
  const between = (n) => (n === 2 ? [tau, Infinity] : n === 1 ? [0, strong ? tau : Infinity] : n === -1 ? [strong ? -tau : -Infinity, 0] : [-Infinity, -tau]);
  const refit = (sweeps) => {
    for (; sweeps > 0; sweeps--) {
      for (let i = 0; i < size; i++) {
        let slope = -prior * skill[i], bend = prior;
        for (const [other, side, answer] of met[i]) { const gap = side * (skill[i] - skill[other]), [l, h] = between(answer), p = sigmoid(gap - l), q = sigmoid(gap - h); slope += side * (1 - p - q); bend += p * (1 - p) + q * (1 - q); }
        skill[i] += Math.max(-1, Math.min(1, slope / bend)); doubt[i] = 1 / bend;
      }
      prior = (5 + size) / (5 * (300 * BETA) ** 2 + skill.reduce((sum, v, i) => sum + v * v + doubt[i], 0));
      if (strong) {
        let score = -Math.log(tau / (400 * BETA)) / 4, weight = 1 / 4;
        for (const [x, y, answer] of duels) { const d = (skill[x] - skill[y]) * Math.sign(answer), p = sigmoid(d - tau), s = (Math.abs(answer) === 2 ? -(1 - p) : (p * (1 - p)) / Math.max(1e-9, sigmoid(d) - p)) * tau; score += s; weight += s * s; }
        tau *= Math.exp(Math.max(-0.3, Math.min(0.3, score / weight)));
      }
    }
  };
  const least = (cost, skip) => { let best = -1, value = Infinity; for (let i = 0; i < size; i++) if (i !== skip) { const c = cost(i) + random() * 1e-6; if (c < value) { best = i; value = c; } } return best; };
  const ask = (x, y) => { const u = random(), felt = hidden[x] - hidden[y] + Math.log(u / (1 - u)) / BETA; return Math.sign(felt) * (strong && Math.abs(felt) > 400 ? 2 : 1); };
  return {
    hidden, duels, elo, fitted: () => skill.map((v) => v / BETA), refit,
    step() {
      const x = least((i) => played[i]), y = least((i) => Math.abs(skill[i] - skill[x]) / BETA + 100 * met[x].filter((m) => m[0] === i).length, x);
      const answer = ask(x, y);
      played[x]++; played[y]++;
      // The same rule, on its own ratings: duels chosen for the other reading would handicap this one
      const a = least((i) => eloPlayed[i]), b = least((i) => Math.abs(elo[i] - elo[a]) + 100 * (eloMet[a][i] || 0), a), move = (ask(a, b) > 0 ? 1 : 0) - sigmoid((elo[a] - elo[b]) * BETA), step = (i) => (eloPlayed[i] < 5 ? 64 : 32);
      elo[a] += step(a) * move; elo[b] -= step(b) * move; eloPlayed[a]++; eloPlayed[b]++; eloMet[a][b] = eloMet[b][a] = (eloMet[a][b] || 0) + 1;
      duels.push([x, y, answer]); met[x].push([y, 1, answer]); met[y].push([x, -1, answer]); refit(3);
      return [[a, b], [x, y]];
    },
  };
}
const centred = (v) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return v.map((x) => x - m); };
function score(found, hidden) {
  let good = 0, all = 0;
  for (let i = 0; i < found.length; i++) for (let j = 0; j < i; j++) { const p = (found[i] - found[j]) * (hidden[i] - hidden[j]); good += p > 0 ? 1 : p === 0 ? 0.5 : 0; all++; }
  const a = centred(found), b = centred(hidden);
  return { order: (100 * good) / all, distance: Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length) };
}
{
  let run, timer, history, shown, pair = [], key = "", seed = 7;
  const END = 500, READERS = [["Constant-step Elo", C.grey], ["Bradley-Terry refit", C.blue]];
  const fig = figure("live", { choices: { tastes: TASTES, answers: [["strong", "With “much better”"], ["plain", "Better or worse only"]] }, draw(plot, s) { const now = s.tastes + s.answers; if (now !== key) { key = now; restart(); } else if (fig.seen && !run.duels.length && !still.matches) start(); paint(); } });
  const play = el("button", { className: "act", type: "button", textContent: "Pause", onclick: () => (timer ? stop() : start()) });
  const round = el("button", { className: "act", type: "button", textContent: "One round", onclick: () => { stop(); for (let i = 0; i < 25 && run.duels.length < END; i++) advance(); paint(); } });
  const again = el("button", { className: "act", type: "button", textContent: "New playlist", onclick: () => { seed++; restart(); } });
  fig.root.querySelector(".controls").append(el("div", { className: "group" }, play, round, again));
  const found = () => [centred(run.elo), centred(run.fitted())];
  const stop = () => { clearInterval(timer); timer = 0; play.textContent = run.duels.length < END ? "Play" : "Done"; };
  const start = () => { if (run.duels.length >= END) return; stop(); play.textContent = "Pause"; timer = setInterval(() => { if (document.hidden) return; advance(); if (run.duels.length >= END) stop(); paint(); }, 55); };
  const advance = () => { pair = run.step(); if (run.duels.length % 5 === 0) history.push([run.duels.length, ...found().map((f) => score(f, run.hidden).order)]); };
  const restart = () => { run = playlist(seed * 7919, fig.state.tastes === "marked", fig.state.answers === "strong"); history = [[0, 50, 50]]; shown = null; pair = []; if (still.matches || !fig.seen) { stop(); paint(); } else start(); };
  let moving = 0;
  const paint = () => {
    const goal = found();
    cancelAnimationFrame(moving);
    const frame = () => {
      let far = 0;
      shown = shown && !still.matches ? shown.map((f, r) => f.map((v, i) => { const d = goal[r][i] - v; far = Math.max(far, Math.abs(d)); return v + d * 0.18; })) : goal;
      scatter(shown); if (far > 1) moving = requestAnimationFrame(frame);
    };
    frame();
    const scores = goal.map((f) => score(f, run.hidden)), W = slot(fig.plot, "race").clientWidth, H = 178, X = (n) => 52 + (n / END) * (W - 70), Y = (v) => 130 - ((v - 50) / 50) * 94;
    slot(fig.plot, "race").innerHTML = `<svg height="${H}" role="img" aria-label="Pairs in order as the duels go"><text class="title" x="0" y="20">pairs in the right order</text><text class="title" x="${W - 14}" y="172" text-anchor="end">answers given</text>` + [50, 75, 100].map((v) => `<line x1="52" x2="${W - 14}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e6e6"/><text x="44" y="${Y(v) + 5}" text-anchor="end">${v}%</text>`).join("") + [0, 100, 200, 300, 400, 500].map((n) => `<text x="${X(n)}" y="149" text-anchor="middle">${n}</text>`).join("") + READERS.map(([, c], r) => `<polyline fill="none" stroke="${c}" stroke-width="2" points="${history.map((h) => `${X(h[0])},${Y(h[r + 1])}`).join(" ")}"/>`).join("") + "</svg>";
    tiles(fig.plot, [[`${run.duels.length}`, `answers, ${(run.duels.length / 25).toFixed(1)} duels per track`], ...scores.map((s, r) => [`${pct(s.order)} · ${pts(s.distance)} points`, `${READERS[r][0]}: order · distance`])]);
  };
  const scatter = (both) => {
    const box = slot(fig.plot, "dots"), W = box.clientWidth, side = W < 560 ? W : (W - 28) / 2, hidden = centred(run.hidden), reach = (run.reach = Math.max(run.reach || 500, 1.06 * Math.max(...hidden.map(Math.abs), ...both.flat().map(Math.abs)))), tall = W < 560 ? 2 * side + 138 : side + 70;
    let g = "";
    both.forEach((f, r) => {
      const ox = W < 560 ? 0 : r * (side + 28), oy = W < 560 ? r * (side + 72) : 0, X = (v) => ox + side / 2 + (v / reach) * (side / 2), Y = (v) => oy + 46 + side / 2 - (v / reach) * (side / 2);
      g += `<circle cx="${ox + 6}" cy="${oy + 10}" r="5" fill="${READERS[r][1]}"/><text class="ink" x="${ox + 18}" y="${oy + 15}">${READERS[r][0]}</text><rect x="${ox + 0.5}" y="${oy + 46.5}" width="${side - 1}" height="${side - 1}" fill="none" stroke="#e2e2e2"/><line x1="${X(-reach)}" y1="${Y(-reach)}" x2="${X(reach)}" y2="${Y(reach)}" stroke="#b9b9b9" stroke-dasharray="6 4" stroke-width="1.5"/>`;
      g += `<text class="title" x="${ox}" y="${oy + 38}">rating found, in points</text><text class="title" x="${ox + side}" y="${oy + side + 64}" text-anchor="end">hidden rating, in points</text>`;
      for (const v of [-0.8, 0, 0.8].map((k) => Math.round((k * reach) / 100) * 100)) g += `<text x="${ox + 6}" y="${Y(v) + 5}">${v}</text><text x="${X(v)}" y="${oy + side + 40}" text-anchor="middle">${v}</text>`;
      const duel = pair[r] || [];
      if (duel.length) g += `<line x1="${X(hidden[duel[0]])}" y1="${Y(f[duel[0]])}" x2="${X(hidden[duel[1]])}" y2="${Y(f[duel[1]])}" stroke="#191919"/>`;
      f.forEach((v, i) => { g += `<circle cx="${X(hidden[i])}" cy="${Y(v)}" r="${duel.includes(i) ? 6.5 : 4.5}" fill="${READERS[r][1]}" stroke="#fff" stroke-width="1.5"/>`; });
    });
    box.innerHTML = `<svg height="${tall}" role="img" aria-label="Rating found against hidden rating, for two readings">${g}</svg>`;
  };
  slot(fig.plot, "dots"); slot(fig.plot, "race");
}

// --- Limits ---
const answerInfo = (gap, tau) => { const b = sigmoid(gap * BETA); if (!tau) return 4 * b * (1 - b); const a = sigmoid((gap - tau) * BETA), c = sigmoid((gap + tau) * BETA); return 4 * (a * (1 - a) ** 2 + (b - a) * (1 - a - b) ** 2 + (c - b) * (1 - b - c) ** 2 + (1 - c) * c * c); };
figure("information", {
  choices: { about: [["gap", "About the gap"], ["scale", "About the scale"]] },
  slides: { tau: { label: "Threshold τ", min: 50, max: 900, step: 1, value: 400, show: points } },
  draw(plot, s, fig) {
    const x = range(0, 1000, 10), best = 417 ** 2 * answerInfo(417), f = s.about === "gap" ? answerInfo : (d, t) => (d * d * answerInfo(d, t)) / best;
    lines(plot, fig, { ylabel: s.about === "gap" ? "information on the gap (even duel = 1)" : "information on the scale (best duel = 1)", x, series: [{ name: "Win or loss", color: C.grey, ys: x.map((d) => f(d)) }, { name: "With “much better”", color: C.blue, ys: x.map((d) => f(d, s.tau)), wide: true }],
      y: s.about === "gap" ? [0, 1.5] : [0, 4], ticks: s.about === "gap" ? [0, 0.5, 1, 1.5] : [0, 1, 2, 3, 4], xticks: [0, 200, 400, 600, 800, 1000], show: (v) => v.toFixed(v % 1 ? 2 : 0), tell: (v) => v.toFixed(2), xlabel: "points between the two tracks" });
    tiles(plot, [0, 200, 400, 800].map((d) => [`× ${(answerInfo(d, s.tau) / answerInfo(d)).toFixed(1)}`, `gain at ${d} points`]));
  },
});
figure("ceiling", {
  choices: { what: [["order", "Pairs in order"], ["error", "Error on a rating"]], tastes: TASTES },
  draw(plot, s, fig) {
    const order = s.what === "order", run = RUNS.curves[`${s.tastes}|binary|spread`], from = order ? 0 : run.x.indexOf(1), x = run.x.slice(from), sd = s.tastes === "close" ? 200 : 530, g = (n) => (n * BETA * BETA * sd * sd) / 4;
    const high = order ? 100 : s.tastes === "close" ? 400 : 500;
    lines(plot, fig, { ylabel: order ? "pairs in the right order" : "typical error on a rating, in points", x, fixed: true, series: [{ name: order ? "Ceiling" : "Smallest possible error, even duels", color: C.grey, ys: x.map((n) => (order ? 100 * (0.5 + Math.asin(Math.sqrt(g(n) / (1 + g(n)))) / Math.PI) : 2 / (BETA * Math.sqrt(n)))) }, { name: "Bradley-Terry refit, simulated", color: C.blue, ys: run[order ? "order" : "distance"].slice(from) }],
      y: order ? [50, 100] : [0, high], ticks: order ? [50, 60, 70, 80, 90, 100] : range(0, high, 100), xticks: [order ? 0.2 : 1, 2, 5, 10, 15, 20], xshow: (v) => +v.toFixed(1), show: order ? pct : pts, tell: order ? pct1 : points, xlabel: "duels per track" });
    const note = slot(plot, "note"); note.textContent = order ? "" : "With very few duels the refit seems to beat the bound: it starts from a belief about the spread, which the bound ignores. Leaving every rating at the start would already give 195 points for close tastes and 520 for marked ones."; note.style.cssText = "color:#5f5f5f;font-size:.95rem";
  },
});

// --- The system ---
const STEPS = [
  ["Read", "Bradley-Terry, refitted", "All the duels of the period are read at once. The spread of the playlist and the meaning of “much better” are fitted with the ratings. A heavy-tailed prior lets a real favourite keep its lead. Every rating comes with its doubt, and two tracks closer than their doubts are tied for now.", "2-ratings.html"],
  ["Choose", "Balanced duels", "The track that has played least meets the closest rating, and each past meeting counts as 100 points of gap. The best fifth plays 1.5 times as often, for pleasure more than for precision. Sides and ties are drawn at random.", "3-answers-and-duels.html#choosing"],
  ["Follow", "Periods of a year", "The ratings of one period are the starting points of the next. Their doubt grows by about 30 points a month, so that a track whose taste changed can move again.", "4-time-and-people.html#time"],
  ["Share", "One voice per person", "Each member keeps their own rating of each track, around a common one. Someone who plays five times more knows their own taste better; they do not weigh five times more.", "4-time-and-people.html#people"],
  ["Serve", "Local update, refit per round", "An answer refits its two tracks. Once per round, every track is refitted. One call stores the answer and returns the next duel, in under a millisecond of calculation on average.", "4-time-and-people.html#cost"],
];
{
  const root = document.getElementById("system-steps"), list = root.querySelector(".steps"), panel = root.querySelector(".panel");
  const open = (i) => { [...list.children].forEach((b, j) => { b.setAttribute("aria-selected", i === j); b.setAttribute("aria-pressed", i === j); }); panel.innerHTML = `<p>${STEPS[i][2]}</p><p><a href="${STEPS[i][3]}">See the measurements</a></p>`; };
  STEPS.forEach(([name, short], i) => { const b = el("button", { type: "button", innerHTML: `${name}<small>${short}</small>`, onclick: () => open(i) }); b.setAttribute("role", "tab"); list.append(b); });
  open(0);
}
figure("result", {
  choices: { what: [["order", "Pairs in order"], ["distance", "Distance to the true ratings"]] },
  draw(plot, s, fig) {
    const order = s.what === "order", runs = ["close", "marked"].map((t) => RUNS.curves[`${t}|free|whole`]), x = runs[0].x;
    lines(plot, fig, { ylabel: order ? "pairs in the right order" : "distance to the true ratings, in points", x, fixed: true, series: [["Close tastes", C.blue], ["Marked tastes", C.orange]].map(([name, color], i) => ({ name, color, ys: runs[i][s.what] })),
      y: order ? [50, 100] : [0, 550], ticks: order ? [50, 60, 70, 80, 90, 100] : [0, 100, 200, 300, 400, 500], show: order ? pct : pts, tell: order ? pct1 : points, xticks: [0.2, 2, 5, 10, 15, 20], xshow: (v) => +v.toFixed(1), xlabel: "duels per track", refs: order ? [{ at: 50, text: "chance" }] : [{ at: 195, text: "no information, close tastes: 195" }, { at: 520, text: "no information, marked tastes: 520" }] });
  },
});
{
  const root = document.getElementById("decisions-list"), md = (t) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>");
  for (const [question, kept, beaten] of tab("README.md#register-of-decisions:0").rows) root.append(el("details", { innerHTML: `<summary><span>${md(question)}</span><span>${md(kept)}</span></summary><p>${md(beaten)}</p>` }));
}
