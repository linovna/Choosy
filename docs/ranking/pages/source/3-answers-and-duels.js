const side = (s) => (s.tastes === "marked" ? 1 : 0);
figure("answers", {
  slides: { tau: { label: "Threshold τ", min: 50, max: 900, step: 10, value: 400, show: points }, margin: { label: "Draw within", min: 0, max: 200, step: 5, value: 50, show: points } },
  draw(plot, s) {
    const tau = Math.max(s.tau, s.margin), names = ["Much worse", "Worse", "Draw", "Better", "Much better"], colors = ["#e2703a", "#f6bd9b", "#bdbdbd", "#9dc8f7", "#257de0"], cut = [-tau, -s.margin, s.margin, tau];
    const at = (d) => { const c = [0, ...cut.map((v) => sigmoid((v - d) * BETA)), 1]; return names.map((_, i) => c[i + 1] - c[i]); };
    legend(slot(plot, "key"), names.map((name, i) => ({ name, color: colors[i] })), null, true);
    const box = slot(plot, "areas"), W = box.clientWidth, H = 326, left = 48, right = W - 18, bottom = 278, X = (d) => left + ((d + 800) / 1600) * (right - left), Y = (v) => bottom - v * 240, xs = range(-800, 800, 20), all = xs.map(at), sum = (row, n) => row.slice(0, n).reduce((a, b) => a + b, 0);
    let g = names.map((_, i) => `<path fill="${colors[i]}" stroke="#fff" stroke-width="1.5" d="M${xs.map((d, j) => `${X(d)},${Y(sum(all[j], i))}`).join("L")}L${xs.map((d, j) => `${X(d)},${Y(sum(all[j], i + 1))}`).reverse().join("L")}Z"/>`).join("");
    g += [0, 0.5, 1].map((v) => `<text x="${left - 8}" y="${Y(v) + 5}" text-anchor="end">${100 * v}%</text>`).join("") + range(-800, 800, 400).map((d) => `<text x="${X(d)}" y="298" text-anchor="middle">${d}</text>`).join("") + `<text class="title" x="${right}" y="321" text-anchor="end">real gap, in points</text><text class="title" x="0" y="16">chance of each answer</text><line class="cross" y1="38" y2="${bottom}" stroke="#191919" visibility="hidden"/>`;
    box.innerHTML = `<svg height="${H}" role="img" aria-label="Chance of each answer by gap">${g}</svg>`;
    box.onpointermove = box.onpointerdown = (e) => { const d = Math.round(Math.max(-800, Math.min(800, ((e.clientX - box.getBoundingClientRect().left - left) / (right - left)) * 1600 - 800)) / 10) * 10, c = box.querySelector(".cross"); c.setAttribute("x1", X(d)); c.setAttribute("x2", X(d)); c.setAttribute("visibility", "visible"); say(e, `A real gap of ${d} points`, at(d).map((v, i) => [`${pct(100 * v)}  ${names[i]}`, colors[i]]).reverse()); };
    box.onpointerleave = () => { hush(); box.querySelector(".cross").setAttribute("visibility", "hidden"); };
  },
});
const STRONG = [["No strong choice", "#bdbdbd"], ["One in ten", "#9dc8f7"], ["One in five", "#519ced"], ["No limit", "#0f4a96"]].map(([name, color]) => ({ name, color }));
figure("needed", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const base = tab("answers.md#how-to-read-strong-choices:0").rows;
    rows(plot, fig, { ylabel: "reading and choice of duels", rows: base.map((r) => ({ name: plain(r[0]).replace("The same, ", "Bradley-Terry, ").replace(", then the line in bold", ", then Bradley-Terry").replace("Constant-step Elo, strong counted twice, closest-pair duels", "Elo, strong counted twice, closest pairs").replace("Constant-step Elo, interval slope, closest-pair duels", "Elo on the intervals, closest pairs").replace("Constant-step Elo, interval slope", "Elo on the intervals").replace("Shrinking-step Elo, interval slope", "Shrinking-step Elo").replace("Full Bayesian, the duel that shrinks most doubt", "Full Bayesian").replace("the duel that teaches most", "most instructive").replace("Bradley-Terry, strong counted as two duels", "Bradley-Terry, strong counted twice"), strong: r[0].startsWith("**"), values: r.slice(1).map((c) => nums(c)[side(s)]) })), series: STRONG, x: s.tastes === "close" ? [80, 140] : [50, 110], ticks: s.tastes === "close" ? [80, 100, 120, 140] : [50, 70, 90, 110], show: pts, tell: (v) => `${v} answers`, xlabel: "answers needed" });
  },
});
figure("listeners", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const t = tab("answers.md#listeners-who-use-them-differently:0"), none = side(s) ? 73 : 112;
    rows(plot, fig, { ylabel: "listener", rows: t.rows.map((r) => ({ name: plain(r[0]), values: r.slice(1).map((c) => nums(c)[side(s)]) })), series: t.head.slice(1).map((name, i) => ({ name: plain(name), color: [C.grey, C.orange, C.aqua, C.blue][i] })), x: side(s) ? [50, 120] : [80, 160], ticks: side(s) ? [60, 80, 100, 120] : [80, 100, 120, 140, 160], show: pts, tell: (v) => `${v} answers`, refs: [{ at: none, text: `without: ${none}` }], xlabel: "answers needed" });
  },
});
figure("limit", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const t = side(s) ? tab("answers.md#should-strong-choices-be-limited:1") : tab("answers.md#should-strong-choices-be-limited:0");
    rows(plot, fig, { ylabel: "listener", rows: t.rows.map((r) => ({ name: plain(r[0]) + (nums(r[5])[0] != null ? ` (says it ${r[5]} of the time)` : ""), values: r.slice(1, 4).map((c) => nums(c)[0]) })), series: [{ name: "10, then one in five", color: "#9dc8f7" }, { name: "10 at the start, no more", color: C.orange }, { name: "No limit", color: "#0f4a96" }], x: side(s) ? [150, 360] : [90, 115], ticks: side(s) ? [150, 200, 250, 300, 350] : [90, 95, 100, 105, 110, 115], show: pts, tell: points, xlabel: "distance to the true ratings, in points" });
  },
});
figure("ration", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    rows(plot, fig, { ylabel: "strong choices given", rows: tab("answers.md#should-strong-choices-be-limited:2").rows.map((r) => ({ name: r[0], values: [nums(r[1])[side(s)]] })).sort((a, b) => a.values[0] - b.values[0]), series: [{ name: "answers needed", color: C.blue }], bars: true, x: [0, 120], ticks: [0, 40, 80, 120], show: pts, xlabel: "answers needed" });
  },
});
figure("draws", {
  choices: { tastes: TASTES, at: [["0", "After 10 duels per track"], ["1", "After 20"]] },
  draw(plot, s, fig) {
    const c = 1 + 2 * side(s);
    rows(plot, fig, { ylabel: "listener", rows: tab("answers.md#draws:0").rows.map((r) => ({ name: r[0] === "Never" ? "Never calls a draw" : `Draw ${r[0].toLowerCase()}`, values: [nums(r[c])[+s.at], nums(r[c + 1])[+s.at]] })), series: [{ name: "Read as exactly equal", color: C.grey }, { name: "Read as a gap under 75 points", color: C.blue }], x: side(s) ? [50, 300] : [60, 120], ticks: side(s) ? [50, 100, 150, 200, 250, 300] : [60, 80, 100, 120], show: pts, tell: points, xlabel: "distance to the true ratings, in points" });
  },
});
figure("piles", {
  choices: { tastes: TASTES, noise: [["0", "Tap as reliable as a duel"], ["1", "× 1.5 noisier"], ["2", "× 2"], ["3", "× 3"]] },
  draw(plot, s, fig) {
    const c = 1 + 2 * side(s), get = (r) => [nums(r[c])[0], nums(r[c + 1])[0]], alone = get(tab("answers.md#piles-a-first-sort-by-hand:0").rows[0]), piles = get(tab("answers.md#piles-a-first-sort-by-hand:1").rows[+s.noise]);
    rows(plot, fig, { ylabel: "moment", rows: [["After 2 duels per track", 0], ["After 10 duels per track", 1]].map(([name, i]) => ({ name, values: [alone[i], piles[i]] })), series: [{ name: "Duels alone", color: C.blue }, { name: "Three piles first", color: C.yellow }], bars: true, x: [50, 100], ticks: [50, 60, 70, 80, 90, 100], show: pct1, tick: pct, xlabel: "pairs in the right order" });
    const d = piles[0] - alone[0];
    tiles(plot, [[`${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)} points`, "of order after 2 duels per track"]]);
  },
});
figure("habits", {
  choices: { what: [["1", "Order"], ["2", "Distance"], ["3", "Spread found, top and bottom"]] },
  draw(plot, s, fig) {
    const c = +s.what, cols = c === 3 ? [3, 4] : [c], names = ["No habit", "First heard +50, at random", "First heard +100, at random", "First heard +200, at random", "One side +100, to the least played", "One side +200, to the least played", "Bottom half twice as vague", "Bottom half four times as vague"], o = { 1: { x: [70, 90], ticks: [70, 75, 80, 85, 90], show: pct1, tick: pct }, 2: { x: [0, 170], ticks: [0, 50, 100, 150], show: pts }, 3: { x: [0.2, 1], ticks: [0.2, 0.4, 0.6, 0.8, 1], show: (v) => v.toFixed(2) } }[c];
    rows(plot, fig, { ylabel: "habit", rows: tab("answers.md#habits-that-distort:0").rows.map((r, i) => ({ name: names[i], values: cols.map((k) => nums(r[k])[0]) })), series: c === 3 ? [{ name: "Top half", color: C.blue }, { name: "Bottom half", color: C.orange }] : [{ name: "After 10 duels per track", color: C.blue }], bars: c === 2, xlabel: { 1: "pairs in the right order", 2: "distance to the true ratings, in points", 3: "share of the real spread" }[c], ...o });
  },
});
figure("choices", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const c = 1 + 2 * side(s);
    rows(plot, fig, { ylabel: "choice of the duels", rows: tab("duels.md#the-landscape:1").rows.map((r) => ({ name: plain(r[0]).replace("The duel that most shrinks the doubt, full Bayesian", "Most doubt removed, full Bayesian").replace("The opponent that teaches most to the least played", "Most instructive opponent").replace("The duel that teaches most, every pair examined", "Most instructive pair of all").replace(" (earlier series)", ""), strong: r[0].startsWith("**"), values: [nums(r[c])[0], nums(r[c + 1])[0]] })), series: [{ name: "2 duels per track", color: "#9dc8f7" }, { name: "10 duels per track", color: C.blue }], x: [60, 100], ticks: [60, 70, 80, 90, 100], show: pct, tell: pct1, xlabel: "pairs in the right order" });
  },
});
figure("sorting", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    const c = 1 + side(s);
    rows(plot, fig, { ylabel: "method", rows: tab("duels.md#why-sorting-algorithms-do-not-fit:0").rows.map((r) => ({ name: r[0].replace("Closest pair of the playlist by an Elo, read by Bradley-Terry", "Closest pairs, read by Bradley-Terry"), values: nums(r[c]) })), series: [{ name: "For 75% of the pairs", color: "#9dc8f7" }, { name: "For 80%", color: C.blue }], x: [0, side(s) ? 150 : 250], ticks: side(s) ? [0, 50, 100, 150] : [0, 50, 100, 150, 200, 250], show: pts, tell: (v) => `${v} answers`, xlabel: "answers needed" });
  },
});
{
  const names = "ABCDEFGH".split(""), START = [420, 250, 160, 60, -40, -150, -270, -430];
  let list, met, next;
  const reset = () => { list = names.map((name, i) => ({ name, rating: START[i], duels: [3, 2, 3, 2, 3, 3, 2, 2][i] })); met = {}; for (const p of ["BD", "DF", "AC", "GH", "BE", "CD"]) met[p] = 1; choose(); };
  const key = (a, b) => [list[a].name, list[b].name].sort().join("");
  const choose = () => { const few = Math.min(...list.map((t) => t.duels)), least = list.map((_, i) => i).filter((i) => list[i].duels === few), a = least[Math.floor(Math.random() * least.length)], cost = (i) => Math.abs(list[i].rating - list[a].rating) + 100 * (met[key(a, i)] || 0); const b = list.map((_, i) => i).filter((i) => i !== a).sort((x, y) => cost(x) - cost(y))[0]; next = { a, b, cost }; };
  const answer = (won) => { const { a, b } = next, k = 120, move = k * ((won ? 1 : 0) - sigmoid((list[a].rating - list[b].rating) * BETA)); list[a].rating += move; list[b].rating -= move; list[a].duels++; list[b].duels++; met[key(a, b)] = (met[key(a, b)] || 0) + 1; choose(); fig.redraw(); };
  const left = el("button", { className: "act", type: "button", onclick: () => answer(true) }), right = el("button", { className: "act", type: "button", onclick: () => answer(false) });
  reset();
  const fig = figure("rule", {
    draw(plot, s, me) {
      const box = slot(plot, "tracks"), H = 336, high = Math.max(620, ...list.map((t) => Math.abs(t.rating))), { a, b, cost } = next;
      left.textContent = `${list[a].name} is better`; right.textContent = `${list[b].name} is better`;
      glide(box, list.map((t) => t.rating), me.instant, (now) => {
        const W = box.clientWidth, X = (i) => ((i + 0.5) / list.length) * W, Y = (v) => 138 - (v / high) * 96;
        let g = `<line x1="0" x2="${W}" y1="138" y2="138" stroke="#e6e6e6"/><text class="title" x="0" y="15">rating</text><text class="title" x="0" y="256">duels played</text><text class="title" x="0" y="306">cost as an opponent, in points</text><line x1="${X(a)}" y1="${Y(now[a])}" x2="${X(b)}" y2="${Y(now[b])}" stroke="#191919" stroke-width="1.5"/>`;
        list.forEach((t, i) => { const on = i === a || i === b; g += `<circle cx="${X(i)}" cy="${Y(now[i])}" r="14" fill="${on ? C.blue : "#d9d9d9"}" stroke="#fff" stroke-width="2"/><text x="${X(i)}" y="${Y(now[i]) + 5}" text-anchor="middle" style="fill:${on ? "#fff" : "#191919"}">${t.name}</text><text class="ink" x="${X(i)}" y="278" text-anchor="middle">${t.duels}</text>${i === a ? "" : `<text x="${X(i)}" y="328" text-anchor="middle">${Math.round(cost(i))}</text>`}`; });
        box.innerHTML = `<svg height="${H}" role="img" aria-label="Eight tracks, their ratings and the next duel">${g}</svg>`;
      });
      const note = slot(plot, "why"); note.setAttribute("aria-live", "polite");
      note.textContent = `${list[a].name} has played least (${list[a].duels} duels). The last line gives the cost of each opponent: ${list[b].name} is the cheapest, ${Math.round(cost(b))} points${met[key(a, b)] ? `, including ${100 * met[key(a, b)]} for past meetings` : ""}.`;
    },
  });
  fig.root.querySelector(".controls").append(el("div", { className: "group" }, left, right, el("button", { type: "button", textContent: "Start again", onclick: () => { reset(); fig.redraw(); } })));
}
figure("chain", {
  choices: { at: [["0", "10 duels per track"], ["2", "40 duels per track"]] },
  draw(plot, s, fig) {
    const t = tab("duels.md#balanced-duels-precisely:0"), x = [2, 4, 8, 16, 32, 49], get = (i) => t.rows[i + +s.at].slice(1).map((c) => nums(c)[0]);
    lines(plot, fig, { ylabel: "pairs in the right order", x, fixed: true, log: true, xshow: (v) => (v === 49 ? "all" : v), series: [{ name: "Close tastes", color: C.blue, dots: true, ys: get(0) }, { name: "Marked tastes", color: C.orange, dots: true, ys: get(3) }], y: [50, 100], ticks: [50, 60, 70, 80, 90, 100], show: pct, xlabel: "nearest tracks that each one meets", head: (v) => (v === 49 ? "Meets anyone" : `Meets its ${v} nearest`) });
  },
});
const PLAY = [tab("duels.md#do-the-extremes-keep-playing:0"), tab("duels.md#do-the-extremes-keep-playing:1")];
figure("shares", {
  choices: { tastes: TASTES },
  draw(plot, s, fig) {
    rows(plot, fig, { ylabel: "choice of the duels", rows: PLAY[side(s)].rows.map((r) => ({ name: plain(r[0]), strong: r[0].startsWith("**"), values: [nums(r[3])[0], nums(r[4])[0]] })), series: [{ name: "Best tenth", color: C.blue }, { name: "Worst tenth", color: C.orange }], x: [0, 1.8], ticks: [0, 0.5, 1, 1.5], show: (v) => v.toFixed(1), tell: (v) => `${v.toFixed(2)} of a fair share`, refs: [{ at: 1, text: "fair share" }], xlabel: "duels played, compared with the mean" });
  },
});
figure("price", {
  choices: { what: [["d1", "Distance at 20 duels"], ["d0", "Distance at 10"], ["o0", "Order at 2"], ["o1", "Order at 20"], ["f", "Best fifth found"]], tastes: TASTES },
  draw(plot, s, fig) {
    const distance = s.what[0] === "d", m = side(s), get = (r) => (s.what === "f" ? nums(r[5])[0] : nums(r[distance ? 2 : 1])[+s.what[1]]);
    const x = distance ? [0, m ? 200 : 120] : { o0: [65, 85], o1: [85, 100], f: [70, 100] }[s.what];
    rows(plot, fig, { ylabel: "choice of the duels", rows: PLAY[m].rows.map((r) => ({ name: plain(r[0]), strong: r[0].startsWith("**"), values: [get(r)] })), series: [{ name: "value", color: C.blue }], bars: distance, x, ticks: distance ? (m ? [0, 50, 100, 150, 200] : [0, 40, 80, 120]) : range(x[0], x[1], 5), show: distance ? pts : pct, tell: distance ? points : pct1, xlabel: distance ? "distance to the true ratings, in points" : s.what === "f" ? "of the true best fifth" : "pairs in the right order" });
  },
});
