// An end the user asked for (workstub end: reason workstub-end) stops the time: the gap after it
// counts nothing, though a person's pause after an agent closing normally counts up to IDLE_MS.
import assert from "node:assert/strict";
import { test } from "node:test";
import { activeMs, sessionOf } from "../lib/sessions.mjs";
import { activeParts } from "../lib/deliver.mjs";

const at = (min) => new Date(Date.UTC(2026, 11, 29, 15, min)).toISOString();
const lines = (reason) => [
  { t: at(0), ev: "prompt", agent: "claude-code", session: "s" },
  { t: at(5), ev: "tool" },
  { t: at(6), ev: "end", reason },
  { t: at(20), ev: "prompt" },
  { t: at(25), ev: "stop" },
];

test("the time after workstub end isn't counted; after an ordinary end it is", () => {
  const MIN = 60_000;
  assert.equal(activeMs(lines("workstub-end")), 11 * MIN, "5 + 1, then 5: not the 14 between");
  assert.equal(activeMs(lines("exit")), 25 * MIN);
  const s = sessionOf(lines("workstub-end"), { id: "claude-code-s" });
  assert.equal(s.active, 11 * MIN);
  assert.equal(activeParts(s.times, s.zones, s.kinds).ms.get("2026-12-29"), 11 * MIN, "the day's time too");
});
