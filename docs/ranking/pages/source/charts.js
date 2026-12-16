// The small chart library shared by the pages. A figure is declared once and redrawn, moving, when its state changes.
const C = { blue: "#257de0", orange: "#f47230", aqua: "#00b894", yellow: "#f2a600", plum: "#b5307f", grey: "#8c8c8c" };
const BETA = Math.LN10 / 400, sigmoid = (v) => 1 / (1 + Math.exp(-v)), still = matchMedia("(prefers-reduced-motion: reduce)");
const tab = (key) => TABLES[key];
const nums = (cell) => (cell.replace(/,(?=\d{3})/g, "").match(/-?\d+(\.\d+)?/g) || []).map(Number);
const plain = (cell) => cell.replace(/[*`]/g, "");
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const el = (tag, attributes = {}, ...children) => { const e = Object.assign(document.createElement(tag), attributes); e.append(...children); return e; };
const range = (from, to, step = 1) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

const tip = document.getElementById("tip");
function say(event, head, lines) {
  tip.innerHTML = `<b>${esc(head)}</b>` + lines.map(([text, color]) => `<div>${color ? `<i style="--c:${color}"></i>` : ""}${esc(text)}</div>`).join("");
  tip.hidden = false;
  tip.style.left = Math.max(8, Math.min(event.clientX + 14, innerWidth - tip.offsetWidth - 8)) + "px";
  tip.style.top = Math.max(8, Math.min(event.clientY + 16, innerHeight - tip.offsetHeight - 8)) + "px";
}
const hush = () => { tip.hidden = true; };

// choices: {key: [[value, label], ...]}. slides: {key: {label, min, max, step, value, show}}. draw(plot, state, figure)
function figure(name, { choices = {}, slides = {}, draw }) {
  const root = document.getElementById("fig-" + name), bar = root.querySelector(".controls"), plot = root.querySelector(".plot");
  const state = {}, fig = { root, plot, state, drawn: false, seen: false, hidden: new Set() };
  fig.redraw = () => { if (fig.drawn) draw(plot, state, fig); };
  for (const [key, options] of Object.entries(choices)) {
    state[key] = options[0][0];
    const group = el("div", { className: "group", role: "group" });
    for (const [value, label] of options) {
      const b = el("button", { type: "button", textContent: label, onclick: () => { state[key] = value; press(); fig.redraw(); } });
      b.dataset.value = value; group.append(b);
    }
    const press = () => group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.value === String(state[key])));
    press(); bar.append(group);
  }
  for (const [key, s] of Object.entries(slides)) {
    state[key] = s.value;
    const out = el("output"), input = el("input", { type: "range", min: s.min, max: s.max, step: s.step, value: s.value });
    const show = () => { out.textContent = s.show ? s.show(state[key]) : state[key]; };
    input.oninput = () => { state[key] = +input.value; show(); fig.instant = true; fig.redraw(); fig.instant = false; };
    show(); bar.append(el("label", { className: "slide" }, el("span", { textContent: s.label }), input, out));
  }
  let width = 0;
  // Drawn at once, so that a link lands at the right height, then again with its animation when it comes into view
  queueMicrotask(() => { fig.drawn = fig.instant = true; width = root.clientWidth; fig.redraw(); fig.instant = false; });
  new IntersectionObserver((entries, watch) => { if (entries.some((e) => e.isIntersecting)) { watch.disconnect(); fig.seen = true; plot.querySelectorAll("[data-slot]").forEach((box) => { box.now = null; }); fig.redraw(); } }, { rootMargin: "0px 0px -12% 0px" }).observe(root);
  new ResizeObserver(() => { if (fig.drawn && Math.abs(root.clientWidth - width) > 1) { width = root.clientWidth; fig.instant = true; fig.redraw(); fig.instant = false; } }).observe(root);
  return fig;
}

// Moves `slot` from its last numbers to the new ones. frame(values, revealed) draws one image.
function glide(slot, values, instant, frame) {
  cancelAnimationFrame(slot.frame);
  const first = !slot.now, from = slot.now && slot.now.length === values.length ? slot.now : values, start = performance.now(), length = first ? 900 : 450;
  const tick = (time) => {
    const t = instant || still.matches ? 1 : Math.min(1, Math.max(0, time - start) / length), e = 1 - (1 - t) ** 3;
    slot.now = values.map((v, i) => from[i] + (v - from[i]) * e);
    frame(slot.now, first ? e : 1);
    if (t < 1) slot.frame = requestAnimationFrame(tick);
  };
  tick(start);
}
const slot = (plot, name) => { let box = plot.querySelector(`[data-slot="${name}"]`); if (!box) { box = el("div"); box.dataset.slot = name; plot.append(box); } return box; };

function legend(box, series, fig, round) {
  box.className = "legend"; box.innerHTML = "";
  for (const s of series) {
    const mark = `<i class="${round ? "dot" : s.dash ? "dash" : ""}" style="--c:${s.color}"></i>`;
    if (!fig) { box.append(el("span", { innerHTML: mark + esc(s.name) })); continue; }
    const b = el("button", { type: "button", innerHTML: mark + esc(s.name), title: "Show or hide", onclick: () => { fig.hidden.has(s.name) ? fig.hidden.delete(s.name) : fig.hidden.add(s.name); fig.redraw(); } });
    b.setAttribute("aria-pressed", !fig.hidden.has(s.name)); box.append(b);
  }
}

// No chart without the title of its axes: ylabel stands above the vertical axis, or names the rows.
const titled = (fig, o) => { if (!o.xlabel || !o.ylabel) throw new Error(`${fig.root.id}: an axis has no title`); };

// The scale asked for, widened by whole steps until every value fits: nothing is ever drawn at the edge in place of its
// real position.
function fit([low, high], ticks, values, log) {
  const known = values.filter((v) => v != null && !Number.isNaN(v)), most = Math.max(high, ...known), least = log ? low : Math.min(low, ...known);
  if (most <= high && least >= low) return [[low, high], ticks];
  let step = ticks[ticks.length - 1] - ticks[ticks.length - 2];
  if (log) { while (high < most) ticks = [...ticks, (high *= 10)]; return [[low, high], ticks]; }
  while ((most - least) / step > 7) step *= 2;
  const first = least < low ? Math.floor(least / step) * step : low, last = most > high ? Math.ceil(most / step) * step : high, start = Math.ceil(first / step) * step;
  return [[first, last], range(start, start + Math.floor((last - start) / step + 1e-9) * step, step)];
}

// o: {x, series: [{name, color, ys, dash, dots, wide}], y: [low, high], ticks, xticks, show, xshow, xlabel, ylabel, refs, log, head, area, height}
function lines(plot, fig, o, name = "lines") {
  titled(fig, o);
  if (o.series.length > 1 && !o.bare) legend(slot(plot, name + "-legend"), o.series, o.fixed ? null : fig);
  const box = slot(plot, name), W = box.clientWidth, H = (o.height || 320) + 24, left = o.left || 52, right = W - 24, top = o.refs?.length ? 48 : 36, bottom = H - 48;
  const shown = o.series.filter((s) => !fig.hidden.has(s.name));
  const at = o.log ? (v) => Math.log(v) : (v) => v, x0 = at(o.x[0]), x1 = at(o.x[o.x.length - 1]), X = (v) => left + ((at(v) - x0) / (x1 - x0)) * (right - left);
  const [y, ticks] = fit(o.y, o.ticks, [...shown.flatMap((s) => s.ys), ...(o.refs || []).map((r) => r.at)]);
  const flat = [...y, ...shown.flatMap((s) => s.ys.map((v) => v ?? NaN))], sign = shown.map((s) => s.name).join();
  if (box.sign !== sign && box.now) box.now = null, box.again = true;
  box.sign = sign;
  glide(box, flat, fig.instant || box.again, (now, revealed) => {
    const [low, high] = now, Y = (v) => bottom - ((v - low) / (high - low)) * (bottom - top);
    let g = `<defs><clipPath id="${fig.root.id}-${name}"><rect x="0" y="${top - 6}" width="${left + (right - left + 14) * revealed}" height="${bottom - top + 12}"/></clipPath></defs>`;
    for (const t of ticks) if (t >= low - 1e-9 && t <= high + 1e-9) g += `<line x1="${left}" x2="${right}" y1="${Y(t)}" y2="${Y(t)}" stroke="#e6e6e6"/><text x="${left - 9}" y="${Y(t) + 5}" text-anchor="end">${o.show(t)}</text>`;
    for (const t of o.xticks || o.x) g += `<text x="${X(t)}" y="${bottom + 20}" text-anchor="middle">${o.xshow ? o.xshow(t) : t}</text>`;
    g += `<text class="title" x="${right}" y="${H - 5}" text-anchor="end">${esc(o.xlabel)}</text><text class="title" x="0" y="14">${esc(o.ylabel)}</text>`;
    let k = 2;
    const drawn = shown.map((s) => s.ys.map(() => now[k++]));
    g += `<g clip-path="url(#${fig.root.id}-${name})">`;
    for (const r of o.refs || []) if (r.at != null && r.at <= high && r.at >= low) g += `<line x1="${left}" x2="${right}" y1="${Y(r.at)}" y2="${Y(r.at)}" stroke="#5f5f5f" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    drawn.forEach((ys, i) => {
      const s = shown[i], points = ys.map((v, j) => [X(o.x[j]), v]).filter((p) => !Number.isNaN(p[1])).map(([x, v]) => [x, Y(v)]);
      g += `<polyline fill="none" stroke="${s.color}" stroke-width="${s.wide ? 3 : 2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="7 5"' : ""} points="${points.join(" ")}"/>`;
      if (s.dots) for (const [x, y] of points) g += `<circle cx="${x}" cy="${y}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`;
    });
    g += "</g>";
    for (const r of o.refs || []) if (r.at <= high && r.at >= low) g += `<text class="halo" x="${r.left ? left : right}" y="${Y(r.at) - 7}" text-anchor="${r.left ? "start" : "end"}">${esc(r.text)}</text>`;
    if (o.mark != null) g += `<line x1="${X(o.mark)}" x2="${X(o.mark)}" y1="${top}" y2="${bottom}" stroke="#191919" stroke-width="1.5"/>`;
    g += `<line class="cross" y1="${top}" y2="${bottom}" stroke="#5f5f5f" visibility="hidden"/>`;
    box.innerHTML = `<svg height="${H}" role="img" aria-label="${esc(o.label || fig.root.querySelector("figcaption").textContent)}">${g}</svg>`;
  });
  box.again = false;
  box.onpointermove = box.onpointerdown = (event) => {
    const px = event.clientX - box.getBoundingClientRect().left;
    const i = o.x.reduce((best, v, j) => (Math.abs(X(v) - px) < Math.abs(X(o.x[best]) - px) ? j : best), 0), cross = box.querySelector(".cross");
    if (!cross) return;
    cross.setAttribute("x1", X(o.x[i])); cross.setAttribute("x2", X(o.x[i])); cross.setAttribute("visibility", "visible");
    say(event, o.head ? o.head(o.x[i]) : `${o.xshow ? o.xshow(o.x[i]) : o.x[i]} ${o.xlabel}`,
      shown.filter((s) => s.ys[i] != null && !Number.isNaN(s.ys[i])).sort((a, b) => b.ys[i] - a.ys[i]).map((s) => [(o.tell || o.show)(s.ys[i]) + (shown.length > 1 ? `  ${s.name}` : ""), s.color]));
  };
  box.onpointerleave = () => { hush(); box.querySelector(".cross")?.setAttribute("visibility", "hidden"); };
}

// One line per row, one mark per series. o: {rows: [{name, values, strong}], series, x: [low, high], ticks, show, bars, refs, xlabel, ylabel, log}
function rows(plot, fig, o, name = "rows") {
  titled(fig, o);
  if (o.series.length > 1) legend(slot(plot, name + "-legend"), o.series, null, true);
  const box = slot(plot, name), W = box.clientWidth, narrow = W < 560, left = narrow ? 22 : Math.min(330, W * 0.42), right = W - 46;
  const thick = o.bars ? 12 : 0, gap = o.bars ? o.series.length * (thick + 2) + 12 : 30, step = gap + (narrow ? 21 : 0), over = narrow && o.refs ? 22 : 0, top = 28 + over, H = top + o.rows.length * step + 46, bottom = H - 42;
  const at = o.log ? Math.log10 : (v) => v;
  const [x, ticks] = fit(o.x, o.ticks, o.rows.flatMap((r) => r.values), o.log);
  glide(box, [...x, ...o.rows.flatMap((r) => r.values.map((v) => v ?? NaN))], fig.instant, (now, revealed) => {
    const [low, high] = now, X = (v) => left + ((at(v) - at(low)) / (at(high) - at(low))) * (right - left);
    let g = "", k = 2;
    for (const t of ticks) if (t >= low - 1e-9 && t <= high + 1e-9 && !(narrow && o.log && Math.log10(t) % 2)) g += `<line x1="${X(t)}" x2="${X(t)}" y1="${top}" y2="${bottom}" stroke="#e6e6e6"/><text x="${X(t)}" y="${bottom + 19}" text-anchor="${narrow && o.log && t === ticks[0] ? "start" : "middle"}">${(o.tick || o.show)(t)}</text>`;
    g += `<text class="title" x="${right}" y="${H - 4}" text-anchor="end">${esc(o.xlabel)}</text><text class="title" x="${narrow ? 0 : left - 14}" y="14" text-anchor="${narrow ? "start" : "end"}">${esc(o.ylabel)}</text>`;
    for (const r of o.refs || []) g += `<line x1="${X(r.at)}" x2="${X(r.at)}" y1="${top}" y2="${bottom}" stroke="#5f5f5f" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${X(r.at)}" y="${14 + over}" text-anchor="${X(r.at) > W * 0.7 ? "end" : "middle"}">${esc(r.text)}</text>`;
    o.rows.forEach((r, i) => {
      const y0 = top + i * step, mid = y0 + (narrow ? 21 : 0) + gap / 2;
      g += `<text class="ink" x="${narrow ? 0 : left - 14}" y="${narrow ? y0 + 15 : mid + 5}" text-anchor="${narrow ? "start" : "end"}" ${r.strong ? 'font-weight="700"' : ""}>${esc(r.name)}</text>`;
      const values = r.values.map(() => now[k++]), known = values.filter((v) => !Number.isNaN(v));
      if (o.bars) values.forEach((v, j) => {
        if (Number.isNaN(v)) return;
        const y = mid - (o.series.length * (thick + 2) - 2) / 2 + j * (thick + 2), w = Math.max(1, (X(v) - left) * revealed), q = Math.min(4, w);
        g += `<path d="M${left},${y}h${w - q}q${q},0 ${q},${q}v${thick - 2 * q}q0,${q} ${-q},${q}h${q - w}z" fill="${o.series[j].color}"/><text class="ink" x="${left + w + 6}" y="${y + thick - 1}">${o.show(r.values[j])}</text>`;
      });
      else {
        const xs = values.map((v) => left + (X(v) - left) * revealed), all = xs.filter((v) => !Number.isNaN(v));
        g += `<line x1="${left}" x2="${right}" y1="${mid}" y2="${mid}" stroke="#efefef"/>`;
        if (known.length > 1) g += `<line x1="${Math.min(...all)}" x2="${Math.max(...all)}" y1="${mid}" y2="${mid}" stroke="#bdbdbd" stroke-width="2"/>`;
        xs.forEach((v, j) => { if (!Number.isNaN(v)) g += `<circle cx="${v}" cy="${mid}" r="${6 + 3 * xs.slice(j + 1).filter((w) => Math.abs(w - v) < 4).length}" fill="${o.series[j].color}" stroke="#fff" stroke-width="2"/>`; });
      }
    });
    box.innerHTML = `<svg height="${H}" role="img" aria-label="${esc(fig.root.querySelector("figcaption").textContent)}">${g}</svg>`;
  });
  box.onpointermove = box.onpointerdown = (event) => {
    const r = o.rows[Math.floor((event.clientY - box.getBoundingClientRect().top - top) / step)];
    if (!r) return hush();
    say(event, r.name, r.values.flatMap((v, j) => (v == null ? [] : [[(o.tell || o.show)(v) + (o.series.length > 1 ? `  ${o.series[j].name}` : ""), o.series[j].color]])));
  };
  box.onpointerleave = hush;
}
const tiles = (plot, items) => { const box = slot(plot, "tiles"); box.className = "tiles"; box.innerHTML = items.map(([value, text]) => `<div><b>${esc(value)}</b><span>${esc(text)}</span></div>`).join(""); };

const pct = (v) => `${Math.round(v)}%`, pct1 = (v) => `${v.toFixed(1)}%`, pts = (v) => `${Math.round(v)}`, points = (v) => `${Math.round(v)} points`;
const TASTES = [["close", "Close tastes"], ["marked", "Marked tastes"]];

// A link to a folded note opens it.
function unfold() { const note = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (!note) return; for (let e = note; e; e = e.parentElement) if (e.tagName === "DETAILS") e.open = true; note.scrollIntoView({ behavior: "instant" }); }
addEventListener("hashchange", unfold); addEventListener("load", unfold);
