// Screens of the real app on the demo workspace (tests/demo), as PNGs at twice their size, for a
// review: the Overview (desktop, phone, dark), an empty Overview and the Work log. (The homepage's
// work log is HTML: tools/samples/home-month.mjs.)
//   WORKSTUB_DEV=1 sh scripts/with-tmp.sh node tests/demo/shots.mjs <out dir>
// Always the same month (November 2026), day and time zone, so the pictures only change when the
// app does.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { accountApi, signIn, siteSessionOf, startPlan, startServer, user } from "../blackbox/harness.mjs";
import { seedDemo } from "./seed.mjs";

const MONTH = "2026-11", DAY = "2026-11-06", ZONE = "America/Toronto";
const out = process.argv[2];
if (!out) throw new Error("usage: node tests/demo/shots.mjs <out dir>");
mkdirSync(out, { recursive: true });
const { chromium } = await import("playwright");

const server = await startServer(), u = user(server);
await seedDemo(server, u, { month: MONTH });
// The pictures show a month's work as it is once reviewed: the one session left to assign is assigned.
const api = accountApi(server, u);
const { entries } = (await api("GET", `/v1/entries?from=${MONTH}-01&to=${MONTH}-30`)).body;
for (const e of entries.filter((x) => x.client === null)) await api("PATCH", `/v1/entries/${encodeURIComponent(e.key)}`, { client: "Personal projects", billable: false });
const browser = await chromium.launch();

async function shot(who, { width, height = 900, hash, theme = "light", name, clip, now, css }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme, timezoneId: ZONE, locale: "en-US" });
  if (now) await ctx.addInitScript(`{ const T = ${Date.parse(now)}, D = Date; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }; }`);
  const p = await ctx.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(server.url + "/contact");
  await p.evaluate(([s, t]) => { localStorage.setItem("ws-session", s); localStorage.setItem("ws-consent", "no"); localStorage.setItem("ws-theme", t); }, [await siteSessionOf(server, who), theme]);
  await p.goto(server.url + "/app" + hash);
  await p.waitForLoadState("networkidle");
  if (css) await p.addStyleTag({ content: css });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  const area = clip ? await clip(p) : undefined;
  await p.screenshot({ path: join(out, `${name}.png`), fullPage: !area, ...(area ? { clip: area } : {}) });
  if (errors.length) throw new Error(`${name}: ${errors.join("; ")}`);
  await ctx.close();
  console.log(name);
}
// "Today" is the month's last Friday, late afternoon; the server's clock is moved to the same
// evening so the billing cycle counted is November's.
const now = "2026-11-27T17:30:00-05:00";
await server.advance(Date.parse(now) - server.now().getTime());
const empty = user(server);
await signIn(server, empty, "new@example.com");
await startPlan(server, empty);
await shot(u, { width: 1440, hash: "#overview", name: "overview-desktop", now });
await shot(u, { width: 390, hash: "#overview", name: "overview-phone", now });
await shot(u, { width: 1440, hash: "#overview", theme: "dark", name: "overview-desktop-dark", now });
await shot(empty, { width: 1440, hash: "#overview", name: "overview-empty", now });
await shot(u, { width: 1440, hash: `#work/${DAY}`, name: "worklog-day", now });
await browser.close();
server.stop();
