// The owner's rule: the account's caps (storage, requests a day) are guards against abuse, never
// told to users: no page, doc or reference names them, and none promises "unlimited" either.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const files = (dir, ext) => readdirSync(new URL(dir, root), { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => `${dir}${f}`);
const LIMITS = /\b1 ?GB\b|\b(2,?000|20,?000) (requests|a day)|requests a day|\bunlimited\b|\bquotas?\b/i;

test("no page, doc or reference tells users the account's caps", () => {
  const all = [...files("site/", ".html").filter((f) => !f.startsWith("site/vendor/")), ...files("docs/", ".md"), "README.md", "scripts/docs-site.mjs"];
  const found = all.flatMap((f) => readFileSync(new URL(f, root), "utf8").split("\n").flatMap((l, i) => (LIMITS.test(l) ? [`${f}:${i + 1}: ${l.trim().slice(0, 120)}`] : [])));
  assert.deepEqual(found, []);
});
