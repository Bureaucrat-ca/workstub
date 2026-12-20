// The homepage's work log (site/samples/month.json): the demo workspace's November 2026
// (tests/demo/dataset.mjs), seeded into a fake server on Professional and read back through
// GET /v1/entries (each day) and GET /v1/earnings on November 30 (the month's totals), so the
// figures are the ones the app shows for that month: same rounding, same rates, same billable
// rules. Work no client is assigned to bills nothing until it is. Only what the page shows is
// kept: no keys, hashes or receipts. Everything in it is made up (see the dataset).
// Then it writes the homepage's work log (site/index.html, between <!-- month --> and
// <!-- /month -->) and status line (<!-- statusline --> … <!-- /statusline -->) from it, with
// site/pages/home-month.js, the code that redraws a picked day in the browser, and the status
// line's own code (lib/statusline.mjs).
// Usage: WORKSTUB_DEV=1 sh scripts/with-tmp.sh node tools/samples/home-month.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { lineOf } from "../../lib/statusline.mjs";
import { calendarHtml, dayHtml, dayOf, summaryHtml } from "../../site/pages/home-month.js";
import { accountApi, startServer, user } from "../../tests/blackbox/harness.mjs";
import { CLIENTS } from "../../tests/demo/dataset.mjs";
import { seedDemo } from "../../tests/demo/seed.mjs";

const MONTH = "2026-11", PICKED = "2026-11-06";
// The status line on the month's last day of work for one client, as its own line shows it.
const LINE = { client: "Acme Systems", date: "2026-11-27" };
const site = (f) => new URL(`../../site/${f}`, import.meta.url).pathname;
const server = await startServer(), u = user(server);
const pad = (n) => String(n).padStart(2, "0");
// The dataset's times are this computer's local time; read them back the same way.
const hm = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const cents = (n) => Math.round(n * 100) / 100;
try {
  await seedDemo(server, u, { month: MONTH });
  const api = accountApi(server, u);
  const r = await api("GET", `/v1/entries?from=${MONTH}-01&to=${MONTH}-30`);
  if (r.status !== 200) throw new Error(`entries: ${r.status}`);
  const entries = r.body.entries.map((e) => {
    const billable = e.billable && !!e.client && CLIENTS[e.client]?.billable !== false, hours = billable ? e.hours : 0;
    return {
      date: e.date, ...(e.kind === "manual" ? { manual: true } : { agent: e.agent, start: hm(e.start), end: hm(e.end), recorded: e.recorded }),
      description: e.description, client: e.client ?? null, hours, amount: cents(hours * (CLIENTS[e.client]?.rate ?? 0)),
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || (a.manual ? 1 : 0) - (b.manual ? 1 : 0) || (a.start ?? "").localeCompare(b.start ?? ""));
  await server.advance(Date.parse(`${MONTH}-30T18:00:00-05:00`) - server.now().getTime());
  const earned = await api("GET", "/v1/earnings");
  if (earned.status !== 200) throw new Error(`earnings: ${earned.status}`);
  const sum = (list, f) => cents(list.reduce((a, x) => a + f(x), 0)), cycles = earned.body.clients.map((c) => c.cycle);
  const totals = { amount: sum(cycles, (c) => c.unbilled.amount ?? 0), hours: sum(cycles, (c) => c.billable), recorded: sum(cycles, (c) => c.recorded), manual: sum(cycles, (c) => c.manual) };
  // The days add up to the month: a day's hours are what it bills.
  if (sum(entries, (e) => e.amount) !== totals.amount || sum(entries, (e) => e.hours) !== totals.hours) throw new Error(`days ${sum(entries, (e) => e.amount)} / ${sum(entries, (e) => e.hours)} h, month ${JSON.stringify(totals)}`);
  const month = { month: MONTH, currency: "CAD", totals, entries };
  writeFileSync(site("samples/month.json"), JSON.stringify(month) + "\n");

  const mine = (f) => entries.filter((e) => e.client === LINE.client && f(e));
  const today = { billable: sum(mine((e) => e.date === LINE.date), (e) => e.hours), amount: sum(mine((e) => e.date === LINE.date), (e) => e.amount) };
  const cycle = { kind: "month", from: `${MONTH}-01`, to: `${MONTH}-30`, billable: sum(mine((e) => e.date <= LINE.date), (e) => e.hours) };
  const unbilled = sum(mine((e) => e.date <= LINE.date), (e) => e.amount);
  const line = `${LINE.client} · ${lineOf({ clients: [{ client: LINE.client, rate: CLIENTS[LINE.client].rate, today, cycle: { ...cycle, unbilled: { amount: unbilled } } }], totals: [{ currency: "CAD", today, cycle: { billable: cycle.billable, unbilled } }] })}`;

  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  const region = (html, name, body, inline) => {
    const re = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
    if (!re.test(html)) throw new Error(`site/index.html: no <!-- ${name} --> region`);
    return html.replace(re, (_, a, b) => (inline ? `${a}${body}${b}` : `${a}\n${body}\n${b}`));
  };
  const work = `${summaryHtml(month)}
<div class="wl-body">
<div class="wl-cal"><p class="wl-h"><b>November 2026</b><span>Hours billable each day</span></p>
${calendarHtml(month, PICKED)}</div>
<div class="wl-day" id="wl-day" aria-live="polite">
${dayHtml(month, PICKED)}
</div>
</div>
<script type="application/json" id="wl-data">${JSON.stringify(month).replace(/</g, "\\u003c")}</script>`;
  let html = readFileSync(site("index.html"), "utf8");
  html = region(html, "month", work);
  html = region(html, "statusline", `<span aria-hidden="true">${esc(line)}</span>`, true);
  writeFileSync(site("index.html"), html);
  console.log(JSON.stringify(month.totals), entries.length, "entries;", dayOf(month, PICKED).hours, "h on", PICKED, "|", line);
} finally { server.stop(); }
