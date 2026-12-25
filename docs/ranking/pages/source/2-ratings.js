const pick = (s, i) => (s.tastes === "marked" ? i : 0);
figure("same", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const c = s.tastes === "close" ? 1 : 3;
    rows(plot, fig, { ylabel: "reading of the duels", rows: tab("ratings.md#same-duels-different-readings:0").rows.map((r) => ({ name: plain(r[0]), values: [nums(r[c])[0], nums(r[c + 1])[0]] })).sort((a, b) => b.values[1] - a.values[1]), series: [{ name: "2 duels per track", color: "#9dc8f7" }, { name: "10 duels per track", color: C.blue }], x: [60, 100], ticks: [60, 70, 80, 90, 100], show: pct, tell: pct1, xlabel: "pairs in the right order" });
  },
});
const FIELD = {
  plain: [["Constant-step Elo", C.grey, "binary|elo"], ["Shrinking-step Elo", C.orange, "binary|step"], ["Bradley-Terry, fixed prior", C.aqua, "binary|fixed"], ["Bradley-Terry, spread fitted", C.blue, "binary|spread"], ["The same, heavy tail", C.plum, "binary|heavy"]],
  capped: [["Shrinking-step Elo", C.orange, "strong|step"], ["Bradley-Terry, spread fitted", C.blue, "strong|spread"]],
  free: [["Bradley-Terry, fixed prior", C.aqua, "free|fixed"], ["Bradley-Terry, spread fitted", C.blue, "free|spread"], ["Complete system", C.plum, "free|whole"]],
};
figure("race", {
  choices: { what: [["order", "Order"], ["distance", "Distance"], ["scale", "Scale"]], tastes: TASTES, answers: [["plain", "Win or loss"], ["capped", "Strong choices, capped"], ["free", "Strong choices, free"]] },
  draw(plot, s, fig) {
    const marked = s.tastes === "marked", series = FIELD[s.answers].map(([name, color, key]) => ({ name, color, ys: RUNS.curves[`${s.tastes}|${key}`][s.what] }));
    const look = {
      order: { y: [50, 100], ticks: [50, 60, 70, 80, 90, 100], show: pct, tell: pct1, refs: [] },
      distance: { y: [0, marked ? 550 : 220], ticks: marked ? [0, 100, 200, 300, 400, 500] : [0, 50, 100, 150, 200], show: pts, tell: points, refs: [{ at: marked ? 520 : 195, text: "no information" }] },
      scale: { y: [0, 1.25], ticks: [0, 0.25, 0.5, 0.75, 1, 1.25], show: (v) => v.toFixed(2), refs: [{ at: 1, text: "right scale", left: true }] },
    }[s.what];
    lines(plot, fig, { ylabel: { order: "pairs in the right order", distance: "distance to the true ratings, in points", scale: "share of the real spread found" }[s.what], x: RUNS.curves["close|binary|elo"].x, xticks: [0.2, 2, 5, 10, 15, 20], xshow: (v) => +v.toFixed(1), series, xlabel: "duels per track", ...look });
  },
});
figure("step", {
  slides: { k: { label: "Step K", min: 4, max: 80, step: 1, value: 32 } },
  draw(plot, s, fig) {
    const x = range(0, 80), way = (k) => x.map((m) => 100 * (1 - Math.exp((-m * k * BETA) / 4))), noise = Math.sqrt(s.k / (2 * BETA));
    lines(plot, fig, { ylabel: "share of the way to the true rating", x, fixed: true, series: [...[8, 64].map((k) => ({ name: `K = ${k}`, color: "#bdbdbd", dash: k === 8, ys: way(k) })), { name: `K = ${s.k}`, color: C.blue, wide: true, ys: way(s.k) }], y: [0, 100], ticks: [0, 25, 50, 75, 100], xticks: [0, 20, 40, 60, 80], show: pct, xlabel: "duels played by the track" });
    tiles(plot, [[`${Math.round((Math.log(10) * 4) / (s.k * BETA))} duels`, "to go 90% of the way"], [points(noise), "of noise that never fades"], [pct1(100 * (0.5 + Math.atan(195 / noise) / Math.PI)), "of the pairs in order, at best"]]);
  },
});
figure("spread", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const c = s.tastes === "close" ? 1 : 4, color = { 150: C.orange, 300: C.aqua, 600: C.yellow };
    lines(plot, fig, { ylabel: "scale found (1 = real spread)", x: [2, 10, 40], series: tab("ratings.md#the-spread-must-be-fitted:0").rows.map((r) => { const n = nums(r[0])[0]; return { name: n ? `${n} points assumed` : "Fitted with the ratings", color: color[n] || C.blue, wide: !n, dots: true, ys: r.slice(c, c + 3).map((v) => nums(v)[0]) }; }), y: [0, 2], ticks: [0, 0.5, 1, 1.5, 2], show: (v) => v.toFixed(v % 1 ? 1 : 0), tell: (v) => v.toFixed(2), log: true, xlabel: "duels per track", refs: [{ at: 1, text: "right scale", left: true }] });
  },
});
figure("hold", {
  choices: { at: [["0", "After 10 duels per track"], ["1", "After 20"]] },
  draw(plot, s, fig) {
    const t = tab("ratings.md#the-spread-must-be-fitted:2"), colors = [C.aqua, "#9dc8f7", C.blue, C.plum, C.orange], order = [0, 1, 2, 3, 4];
    rows(plot, fig, { ylabel: "listener and tastes", rows: t.rows.map((r) => ({ name: r[0], values: order.map((i) => nums(r[i + 1])[+s.at]) })), series: order.map((i) => ({ name: t.head[i + 1], color: colors[i] })), x: [0, 800], ticks: [0, 200, 400, 600, 800], show: pts, tell: points, xlabel: "distance to the true ratings, in points" });
  },
});
figure("lead", {
  choices: { size: [["2", "50 tracks"], ["1", "12 tracks"], ["3", "100 tracks"]] },
  draw(plot, s, fig) {
    lines(plot, fig, { ylabel: "share of the real lead found", x: [5, 10, 20], fixed: true, series: tab("ratings.md#a-heavy-tail-for-the-track-far-ahead:0").rows.map((r, i) => ({ name: ["Normal prior", "Heavy tail"][i], color: [C.blue, C.plum][i], dots: true, ys: nums(r[+s.size]).map((v) => 100 * v) })), y: [0, 100], ticks: [0, 25, 50, 75, 100], show: pct, xlabel: "duels per track", refs: [{ at: 100, text: "real lead" }] });
  },
});
figure("settled", {
  slides: { gap: { label: "Gap found", min: 0, max: 600, step: 5, value: 180, show: points }, doubt: { label: "Doubt σ on each", min: 20, max: 200, step: 5, value: 80, show: points } },
  draw(plot, s) {
    const box = slot(plot, "pair"), W = box.clientWidth, X = (v) => W / 2 + (v / 1450) * W, need = 2 * Math.SQRT2 * s.doubt, done = s.gap > need;
    const track = (at, y, color) => `<line x1="${Math.max(2, X(at - 2 * s.doubt))}" x2="${Math.min(W - 2, X(at + 2 * s.doubt))}" y1="${y}" y2="${y}" stroke="${color}" stroke-width="8" stroke-linecap="round" opacity=".28"/><circle cx="${X(at)}" cy="${y}" r="8" fill="${color}" stroke="#fff" stroke-width="2"/>`;
    box.innerHTML = `<svg height="134" role="img" aria-label="Two ratings with their doubts"><text class="ink" x="${X(-s.gap / 2)}" y="16" text-anchor="middle">track B</text>${track(-s.gap / 2, 36, C.grey)}${track(s.gap / 2, 74, C.blue)}<text class="ink" x="${X(s.gap / 2)}" y="103" text-anchor="middle">track A</text><line x1="0" x2="${W}" y1="112" y2="112" stroke="#191919"/><text class="title" x="${W}" y="130" text-anchor="end">rating, in points</text></svg>`;
    tiles(plot, [[done ? "A is above B" : s.gap > need / 2 ? "A is likely above B" : "Tied for now", done ? "settled" : s.gap > need / 2 ? "not settled yet" : "the gap is within the doubt"], [points(need), "needed to settle it"]]);
  },
});
figure("covered", {
  choices: { at: [["2", "After 20 duels per track"], ["1", "After 10"], ["0", "After 2"]] },
  draw(plot, s, fig) {
    rows(plot, fig, { ylabel: "tastes and listener", rows: tab("ratings.md#the-doubt-and-what-may-be-claimed:1").rows.map((r) => ({ name: r[0], values: r.slice(1).map((c) => nums(c)[+s.at] ?? null) })), series: [{ name: "Fixed prior", color: C.aqua }, { name: "Spread fitted", color: C.blue }, { name: "Complete system", color: C.plum }], x: [0, 100], ticks: [0, 25, 50, 75, 100], show: pct, refs: [{ at: 95, text: "honest: 95%" }], xlabel: "real gaps covered" });
  },
});
figure("stability", {
  choices: { what: [["3", "Pairs swapped per round"], ["1", "Order"], ["2", "Distance"]], tastes: TASTES },
  draw(plot, s, fig) {
    const i = pick(s, 1), o = { 3: { x: [0, 4], ticks: [0, 1, 2, 3, 4], show: pct1, tick: pct }, 1: { x: [80, 100], ticks: [80, 85, 90, 95, 100], show: pct1, tick: pct }, 2: { x: [0, i ? 400 : 120], ticks: i ? [0, 100, 200, 300, 400] : [0, 40, 80, 120], show: pts } }[s.what];
    const list = tab("ratings.md#stability:0").rows.map((r) => ({ name: r[0], values: [nums(r[+s.what].split("/")[i] || "")[0] ?? null] })).filter((r) => r.values[0] != null);
    rows(plot, fig, { ylabel: "reading of the duels", rows: list, series: [{ name: "After 40 duels per track", color: C.blue }], bars: s.what !== "1", xlabel: { 3: "pairs that change order in the last round", 1: "pairs in the right order", 2: "distance to the true ratings, in points" }[s.what], ...o });
  },
});
figure("robust", {
  choices: { what: [["0", "Order"], ["1", "Error"]], tastes: TASTES },
  draw(plot, s, fig) {
    const c = s.tastes === "close" ? 1 : 4, order = s.what === "0";
    rows(plot, fig, { ylabel: "situation", rows: tab("ratings.md#does-it-hold-elsewhere:0").rows.map((r) => ({ name: r[0], values: r.slice(c, c + 3).map((v) => nums(v)[+s.what] ?? null) })).filter((r) => r.values[0] != null), series: [{ name: "Shrinking step", color: C.orange }, { name: "Fixed prior", color: C.aqua }, { name: "Spread fitted", color: C.blue }], x: order ? [70, 100] : [0, 2.2], ticks: order ? [70, 80, 90, 100] : [0, 0.5, 1, 1.5, 2], show: order ? pct : (v) => v.toFixed(1), tell: order ? pct1 : (v) => v.toFixed(2), xlabel: order ? "pairs in the right order" : "error, in shares of the spread" });
  },
});
