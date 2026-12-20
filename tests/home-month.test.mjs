// The homepage's work log is written by tools/samples/home-month.mjs from site/samples/month.json:
// the page, the data and the code that redraws a day stay one rendering.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calendarHtml, dayHtml, dayOf, summaryHtml } from "../site/pages/home-month.js";

const read = (f) => readFileSync(new URL(`../site/${f}`, import.meta.url), "utf8");
const month = JSON.parse(read("samples/month.json")), html = read("index.html");

test("the page holds the month's data as written, and its HTML is the code's for it", () => {
  const data = /<script type="application\/json" id="wl-data">([^<]*)<\/script>/.exec(html);
  assert.deepEqual(JSON.parse(data[1]), month);
  for (const part of [summaryHtml(month), calendarHtml(month, "2026-11-06"), dayHtml(month, "2026-11-06")]) assert.ok(html.includes(part), part.slice(0, 80));
});

test("the month adds up: its days are its totals; made-up names only", () => {
  const days = [...new Set(month.entries.map((e) => e.date))].map((d) => dayOf(month, d));
  const sum = (f) => Math.round(days.reduce((a, d) => a + f(d), 0) * 100) / 100;
  assert.equal(sum((d) => d.amount), month.totals.amount);
  assert.equal(sum((d) => d.hours), month.totals.hours);
  assert.equal(sum((d) => d.manual), month.totals.manual);
  assert.deepEqual([...new Set(month.entries.map((e) => e.client))].sort(), ["Acme Systems", "Globex Partners", "Northwind Labs", "Personal projects", null].sort());
});

test("a day's HTML escapes what it shows", () => {
  const m = { ...month, entries: [{ date: "2026-11-02", agent: "codex", start: "09:00", end: "10:00", recorded: 1, description: "<img src=x onerror=alert(1)>", client: "A & <B>", hours: 1, amount: 100 }] };
  const h = dayHtml(m, "2026-11-02");
  assert.doesNotMatch(h, /<img|<B>/);
  assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(h, /A &amp; &lt;B&gt;/);
});
