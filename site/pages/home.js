// The homepage's work log: pick a day (click, or arrows, Home and End once a day has focus) and
// it shows that day's work. The page's HTML already holds the month and November 6
// (tools/samples/home-month.mjs writes it with the same code); this only redraws the day.
import { dayHtml } from "./home-month.js";

const data = document.getElementById("wl-data"), panel = document.getElementById("wl-day");
if (data && panel) {
  const month = JSON.parse(data.textContent);
  const days = [...document.querySelectorAll(".wl-d[data-date]")];
  const pick = (b, focus) => {
    for (const d of days) { const on = d === b; d.setAttribute("aria-pressed", on); d.tabIndex = on ? 0 : -1; }
    panel.innerHTML = dayHtml(month, b.dataset.date);
    if (focus) b.focus();
  };
  for (const d of days) d.tabIndex = d.getAttribute("aria-pressed") === "true" ? 0 : -1;
  for (const d of days) {
    d.addEventListener("click", () => pick(d));
    d.addEventListener("keydown", (e) => {
      const i = days.indexOf(d);
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + 7, ArrowUp: i - 7, Home: 0, End: days.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      pick(days[Math.max(0, Math.min(days.length - 1, n))], true);
    });
  }
}
