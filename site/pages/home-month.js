// The homepage's work log: a month of the demo workspace (site/samples/month.json, made by
// tools/samples/home-month.mjs) as HTML. Pure functions, no DOM: the same code writes the page's
// static HTML (the generator, in Node) and redraws a picked day in the browser (home.js), so what
// a visitor sees first and after a click is one rendering.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fixed = (n) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const short = (n) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
export const hours = (n) => `${fixed(n)} h`;
export const money = (n) => `$${fixed(n)}`;
const AGENT = { "claude-code": "Claude Code", codex: "Codex" };
// Dates are the month's own ("YYYY-MM-DD"), read in UTC so no time zone moves a day.
const at = (date) => new Date(`${date}T12:00:00Z`);
const dayName = (date) => at(date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const sum = (list, f) => Math.round(list.reduce((a, x) => a + f(x), 0) * 100) / 100;

export function dayOf(month, date) {
  const list = month.entries.filter((e) => e.date === date);
  return { date, list, hours: sum(list, (e) => e.hours), amount: sum(list, (e) => e.amount), recorded: sum(list, (e) => e.recorded ?? 0), manual: sum(list, (e) => (e.manual ? e.hours : 0)) };
}

export function summaryHtml(month) {
  const t = month.totals;
  return `<div class="wl-sum">
  <div class="wl-amount"><span class="lbl">Unbilled · before taxes</span><span class="big">${money(t.amount)}<small>${esc(month.currency)}</small></span></div>
  <div><span class="lbl">Billable</span><span class="fig">${hours(t.hours)}</span></div>
  <div><span class="lbl">Recorded</span><span class="fig">${hours(t.recorded)}</span></div>
  <div><span class="lbl">Added by hand</span><span class="fig">${hours(t.manual)}</span></div>
</div>`;
}

// Monday-first weeks; the days of the months around it are shown, quiet, and can't be picked.
export function calendarHtml(month, picked) {
  const [y, m] = month.month.split("-").map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, prevDays = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
  const cells = [];
  for (let i = lead; i > 0; i--) cells.push(`<span class="wl-d out" aria-hidden="true"><span class="n">${prevDays - i + 1}</span></span>`);
  for (let d = 1; d <= days; d++) {
    const date = `${month.month}-${String(d).padStart(2, "0")}`, day = dayOf(month, date), hand = day.manual > 0;
    const label = `${dayName(date)}: ${day.hours ? hours(day.hours) : "nothing"} billable${hand ? ", some added by hand" : ""}`;
    cells.push(`<button type="button" class="wl-d${day.hours ? " on" : ""}" data-date="${date}" aria-pressed="${date === picked}" aria-label="${esc(label)}"><span class="n">${d}${hand ? '<i class="hand"></i>' : ""}</span><span class="h">${day.hours ? `${short(day.hours)}<span class="u">h</span>` : "–"}</span></button>`);
  }
  for (let d = 1; cells.length % 7; d++) cells.push(`<span class="wl-d out" aria-hidden="true"><span class="n">${d}</span></span>`);
  const head = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<span class="wl-wd" aria-hidden="true">${w}</span>`).join("");
  return `<div class="wl-grid">${head}${cells.join("")}</div>`;
}

export function dayHtml(month, date) {
  const day = dayOf(month, date);
  const facts = [["Billable", day.hours], ...(day.recorded ? [["Recorded", day.recorded]] : []), ...(day.manual ? [["Added by hand", day.manual]] : [])];
  const rows = day.list.map((e) => {
    const how = e.manual ? '<span class="by-hand">Added by hand</span>' : `${e.start} – ${e.end} · ${AGENT[e.agent] || "Recorded"}`;
    const who = e.client ? esc(e.client) : "No client yet";
    const h = e.hours ? hours(e.hours) : `<span class="nb">Not billable</span>`;
    return `<li><span class="w"><small>${how}</small><b>${esc(e.description)}</b><small>${who}</small></span><span class="fig">${h}</span></li>`;
  }).join("");
  return `<div class="wl-dayhead"><h3>${dayName(date)}</h3><span class="fig amt">${money(day.amount)}</span></div>
<p class="wl-facts">${facts.map(([k, v]) => `<span>${k} <b>${hours(v)}</b></span>`).join("")}</p>
${rows ? `<ul class="wl-list">${rows}</ul>` : '<p class="wl-none">Nothing recorded.</p>'}`;
}
