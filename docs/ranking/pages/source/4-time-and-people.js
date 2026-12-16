const short = (t) => plain(t).replace("Shrinking step, floor at K = 10, 16 or 24", "Shrinking step with a floor");
figure("drift", {
  choices: { answers: [["plain", "Win or loss"], ["free", "Free strong choices"]] }, slides: { speed: { label: "Drift", min: 0, max: 40, step: 1, value: 20, show: (v) => `${v} points a month` } },
  draw(plot, s, fig) {
    const t = s.answers === "plain" ? tab("time-and-people.md#two-years-of-regular-use:0") : tab("time-and-people.md#two-years-of-regular-use:1"), at = s.answers === "plain" ? [0, 10, 20, 40] : [0, 20, 40];
    const value = (r) => { const v = r.slice(1).map((c) => nums(c)[0]), i = Math.max(1, at.findIndex((a) => a >= s.speed)), w = (s.speed - at[i - 1]) / (at[i] - at[i - 1]); return v[i - 1] * (1 - w) + v[i] * w; };
    const list = t.rows.map((r) => ({ name: short(r[0]), strong: r[0].startsWith("**"), values: [value(r)] }));
    rows(plot, fig, { ylabel: "reading of the duels", rows: list, series: [{ name: "distance", color: C.blue }], bars: true, x: [0, 200], ticks: [0, 50, 100, 150, 200], show: pts, tell: points, xlabel: "distance to the true ratings, in points" });
    const note = slot(plot, "note"); note.style.cssText = "color:#5f5f5f;font-size:.95rem"; note.textContent = at.includes(s.speed) ? "Simulated value." : `Drawn between two simulated speeds (${at.join(", ")}).`;
  },
});
figure("months", {
  choices: { speed: [["20", "20 points a month"], ["0", "Nothing moves"], ["10", "10"], ["40", "40"]] },
  draw(plot, s, fig) {
    const keep = [["elo, K 32", "Constant step", C.grey], ["shrinking step", "Shrinking step", C.orange], ["doubt grows 20 a month", "Shrinking step, doubt + 20 a month", C.plum], ["refit, whole history", "Refit, whole history", C.aqua], ["refit, half-life 12 months", "Refit, answers halved every year", C.yellow], ["refit, checkpoint every 12 months, doubt 30", "Periods of a year, doubt + 30 a month", C.blue]];
    lines(plot, fig, { ylabel: "distance to the true ratings, in points", x: range(0, 24), xticks: [0, 6, 12, 18, 24], series: keep.map(([key, name, color]) => ({ name, color, wide: color === C.blue, ys: RUNS.drift[`${key}|${s.speed}`] })), y: [0, 240], ticks: [0, 50, 100, 150, 200], show: pts, tell: points, xlabel: "months after the first sort", head: (m) => (m ? `Month ${m}` : "After the first sort") });
  },
});
figure("jump", {
  choices: { when: [["regular", "Regular use"], ["20", "A year away, after 20 duels"], ["40", "A year away, after 40 duels"]] },
  draw(plot, s, fig) {
    const regular = s.when === "regular", t = regular ? tab("time-and-people.md#a-taste-that-changes-at-once:0") : tab("time-and-people.md#coming-back-after-a-year-away:0"), x = regular ? [1, 3, 6, 12, 24] : [1, 3, 6, 12], from = regular ? 2 : s.when === "20" ? 1 : 5;
    const keep = regular ? [[0, "Constant step", C.grey], [1, "Shrinking step", C.orange], [4, "Shrinking step, doubt + 20 a month", C.plum], [5, "Refit, whole history", C.aqua], [7, "Refit, answers halved every year", C.yellow], [10, "Periods of a year, doubt + 15 a month", "#84b9f3"]] : [[0, "Constant step", C.grey], [1, "Shrinking step", C.orange], [3, "Shrinking step, doubt + 20 a month", C.plum], [4, "Refit, whole history", C.aqua], [5, "Refit, answers halved every year", C.yellow], [7, "Periods of a year, doubt + 15 a month", "#84b9f3"], [8, "Periods of a year, doubt + 30 a month", C.blue]];
    lines(plot, fig, { ylabel: "error left on the tracks that moved, in points", x, series: keep.map(([i, name, color]) => ({ name, color, dots: true, wide: i === 8, ys: t.rows[i].slice(from, from + x.length).map((c) => nums(c)[0]) })), y: [0, 320], ticks: [0, 100, 200, 300], show: pts, tell: points, xlabel: regular ? "months after the change" : "months after coming back to play", head: (m) => `After ${m} month${m > 1 ? "s" : ""}` , refs: [{ at: 300, text: "size of the change" }] });
  },
});
figure("voice", {
  slides: { sp: { label: "Distance between people", min: 30, max: 400, step: 5, value: 175, show: points } },
  draw(plot, s, fig) {
    const x = [1, 2, 3, 5, 8, 12, 20, 35, 60, 100, 180, 300], n0 = 1 / (0.2 * (s.sp * BETA) ** 2), f = (n) => n / (1 + n / n0), top = Math.max(8, Math.min(40, Math.ceil(n0 * 1.1)));
    lines(plot, fig, { ylabel: "useful duels", x, log: true, xticks: [1, 3, 10, 30, 100, 300].filter((v) => v), fixed: true, series: [{ name: "Useful duels", color: C.blue, wide: true, ys: x.map(f) }], y: [0, top], ticks: range(0, top, top > 20 ? 10 : 2), show: (v) => v.toFixed(0), tell: (v) => `${v.toFixed(1)} useful duels`, xlabel: "duels played by this person on the track", head: (n) => `${n} duel${n > 1 ? "s" : ""} played`, refs: [{ at: n0, text: `never more than ${n0.toFixed(1)}` }] });
    tiles(plot, [1, 5, 20, 300].map((n) => [f(n).toFixed(1), `for ${n} duel${n > 1 ? "s" : ""}`]));
  },
});
{
  const CASES = [
    [0, "Opposite tastes", "300 duels against 60. Share of the most active one’s taste: 0 is a perfect balance, 1 copies them.", [0, 1], "share of the most active one’s taste"],
    [2, "200 duels against 3", "Share of the most active one’s taste. Nobody can give half the weight to three answers.", [0, 1], "share of the most active one’s taste"],
    [3, "A newcomer", "3 duels facing 200. Largest move of a track: less is calmer.", [0, 200], "largest move of a track, in points"],
    [4, "A small crowd", "5 people, 3 duels each. Lead found for a track 400 points ahead: more is better.", [0, 400], "lead found, in points"],
    [6, "A large crowd", "100 people, 3 duels each. Lead found for a track 400 points ahead: more is better.", [0, 400], "lead found, in points"],
    [7, "Alone", "One person, 100 duels. Lead found for a track 400 points ahead: more is better.", [0, 400], "lead found, in points"],
    [9, "Six who agree", "Distance to their common taste: less is better.", [0, 120], "distance to the common taste, in points"],
    [11, "Six who differ", "Distance to the mean of their tastes: less is better.", [0, 120], "distance to the group’s mean, in points"],
  ];
  figure("groups", {
    choices: { row: CASES.map(([i, name]) => [i, name]) },
    draw(plot, s, fig) {
      const t = tab("time-and-people.md#the-candidates:0"), c = CASES.find((k) => k[0] === +s.row), note = slot(plot, "what"); note.textContent = c[2];
      rows(plot, fig, { ylabel: "way of merging", rows: t.head.slice(1).map((name, i) => ({ name, strong: i === 3, values: [nums(t.rows[+s.row][i + 1])[0]] })), series: [{ name: "value", color: C.blue }], bars: true, xlabel: c[4], x: c[3], ticks: range(c[3][0], c[3][1], (c[3][1] - c[3][0]) / 4), show: c[3][1] === 1 ? (v) => v.toFixed(2) : pts });
    },
  });
}
figure("dial", {
  choices: { row: [["0", "Share of the most active"], ["1", "Move caused by a newcomer"], ["2", "Distance when all agree"]] },
  draw(plot, s, fig) {
    const t = tab("time-and-people.md#balance-or-stability-one-setting:0"), v = t.rows[+s.row].slice(1).map((c) => nums(c)[0]), share = s.row === "0", y = [[-0.1, 0.5], [0, 300], [0, 100]][+s.row];
    lines(plot, fig, { ylabel: ["share of the most active one’s taste", "largest move of a track, in points", "distance to the common taste, in points"][+s.row], x: [50, 150, 300, 600], fixed: true, series: [{ name: "value", color: C.blue, dots: true, ys: v.slice(0, 4) }], y, ticks: share ? [0, 0.1, 0.2, 0.3, 0.4, 0.5] : range(0, y[1], y[1] / 4), show: share ? (n) => n.toFixed(1) : pts, tell: share ? (n) => n.toFixed(2) : points, xlabel: "distance set between people, in points", refs: [{ at: v[4], text: `learned: ${v[4]}` }], height: 280 });
  },
});

// Student tail, by the continued fraction of the incomplete beta function
function tail(t, freedom) {
  const lg = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, sum = 1.000000000190015; for (const k of c) sum += k / ++y; return -(x + 5.5) + (x + 0.5) * Math.log(x + 5.5) + Math.log((2.5066282746310005 * sum) / x); };
  const part = (x, a, b) => { let c = 1, d = 1 - ((a + b) * x) / (a + 1), h; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); h = d; for (let m = 1; m < 300; m++) { for (const k of [(m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m)), (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))]) { d = 1 + k * d; c = 1 + k / c; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); c = Math.abs(c) < 1e-30 ? 1e-30 : c; h *= d * c; } } return h; };
  const a = freedom / 2, b = 0.5, x = freedom / (freedom + t * t), front = Math.exp(lg(a + b) - lg(a) - lg(b) + a * Math.log(x) + b * Math.log(1 - x));
  const beta = x < (a + 1) / (a + b + 2) ? (front * part(x, a, b)) / a : 1 - (front * part(1 - x, b, a)) / b;
  return t > 0 ? beta / 2 : 1 - beta / 2;
}
const quantile = (p) => { let low = -6, high = 6; const cdf = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), q = 0.3989422804 * Math.exp((-z * z) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z > 0 ? 1 - q : q; }; for (let i = 0; i < 40; i++) { const m = (low + high) / 2; cdf(m) < p ? (low = m) : (high = m); } return low; };
const rarity = (n, lead, doubt, spread = 200) => 1 - (1 - tail(lead / Math.sqrt(spread ** 2 * (1 + 1 / (n - 1)) + doubt ** 2), n - 2)) ** n;
figure("rarity", {
  slides: { n: { label: "Tracks", min: 5, max: 200, step: 1, value: 12 }, lead: { label: "Lead over the mean", min: 100, max: 1400, step: 10, value: 600, show: points }, doubt: { label: "Doubt on its rating", min: 0, max: 200, step: 5, value: 60, show: points } },
  draw(plot, s) {
    const box = slot(plot, "strip"), W = box.clientWidth, X = (v) => 12 + ((v + 620) / 2480) * (W - 24), p = rarity(s.n, s.lead, s.doubt);
    let g = `<line x1="0" x2="${W}" y1="58" y2="58" stroke="#191919"/>` + [-400, 0, 400, 800, 1200, 1600].map((v) => `<text x="${X(v)}" y="80" text-anchor="middle">${v > 0 ? "+" : ""}${v}</text>`).join("") + `<text class="title" x="${W}" y="100" text-anchor="end">lead over the mean of the others, in points</text>`;
    for (let i = 1; i < s.n; i++) g += `<circle cx="${X(200 * quantile((i - 0.5) / (s.n - 1)))}" cy="40" r="5" fill="#8c8c8c" fill-opacity=".45"/>`;
    g += `<line x1="${X(s.lead - 2 * s.doubt)}" x2="${Math.min(W, X(s.lead + 2 * s.doubt))}" y1="40" y2="40" stroke="${C.blue}" stroke-width="8" stroke-linecap="round" opacity=".25"/><circle cx="${X(s.lead)}" cy="40" r="8" fill="${C.blue}" stroke="#fff" stroke-width="2"/>`;
    box.innerHTML = `<svg height="104" role="img" aria-label="The leader and the other tracks">${g}</svg>`;
    const one = 1 / p, wins = 100 * sigmoid(s.lead * BETA);
    tiles(plot, [[p > 0.5 ? "Ordinary" : one > 1000 ? "Less than 1 in 1,000" : `1 playlist in ${one < 10 ? one.toFixed(1) : Math.round(one)}`, "of this size has such a leader by chance"], [pct(Math.min(99, wins)), "of duels won against an average track"]]);
  },
});
figure("flagged", {
  draw(plot, s, fig) {
    let size = "";
    rows(plot, fig, { ylabel: "playlist", rows: tab("time-and-people.md#a-track-far-above-the-others:0").rows.map((r) => { if (/^\d/.test(r[0])) size = r[0].split(",")[0]; return { name: /^\d/.test(r[0]) ? r[0] : `${size}, ${r[0].replace(" spreads", "")}`, strong: /^\d/.test(r[0]), values: [nums(r[4])[0], nums(r[5])[0]] }; }), series: [{ name: "Above two deviations", color: C.grey }, { name: "Rarity under 5%", color: C.blue }], x: [0, 100], ticks: [0, 25, 50, 75, 100], show: pct, xlabel: "playlists flagged" });
  },
});
figure("bridges", {
  choices: { what: [["2", "Pairs across albums"], ["1", "Error on the level of an album"], ["4", "Distance"]] },
  draw(plot, s, fig) {
    const t = tab("time-and-people.md#a-general-ranking:0"), x = t.rows.map((r) => nums(r[0])[0]), order = s.what === "2", series = [{ name: "Simulated", color: C.blue, dots: true, ys: t.rows.map((r) => nums(r[+s.what])[0]) }];
    if (s.what === "1") series.push({ name: "Rule of thumb", color: C.grey, dash: true, ys: x.map((n) => (n > 1 ? 2 / (BETA * Math.sqrt(2 * n)) : NaN)) });
    lines(plot, fig, { ylabel: { 1: "error on the level of an album, in points", 2: "pairs across albums in the right order", 4: "distance to the true ratings, in points" }[s.what], x, fixed: true, series, y: order ? [50, 100] : [0, 250], ticks: order ? [50, 60, 70, 80, 90, 100] : [0, 50, 100, 150, 200, 250], xticks: [0, 5, 10, 20, 50], show: order ? pct : pts, tell: order ? pct1 : points, xlabel: "bridges started per album", refs: order ? [{ at: 50, text: "chance" }] : [] });
  },
});
figure("cost", {
  choices: { row: [["1", "200 tracks, 4,000 duels"], ["0", "50 tracks, 1,000 duels"], ["2", "200 tracks, 50,000 duels"]] },
  draw(plot, s, fig) {
    const t = tab("building.md#the-calculation:0"), r = t.rows[+s.row];
    rows(plot, fig, { ylabel: "calculation", rows: t.head.slice(1, 5).map((name, i) => ({ name, values: [nums(r[i + 1])[0]] })), series: [{ name: "time", color: C.blue }], xlabel: "computing time", bars: true, log: true, x: [0.01, 10000], ticks: [0.01, 0.1, 1, 10, 100, 1000, 10000], show: (v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)} s` : `${v} ms`) });
  },
});
