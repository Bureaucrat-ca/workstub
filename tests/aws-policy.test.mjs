// The server's role (scripts/aws_setup.py) allows every SES action the server uses: an email with
// attachments (server/outside.mjs: Content.Raw) needs ses:SendRawEmail, a plain one ses:SendEmail.
// Without it the documents' email failed on the account (daily run, 2027-01-01).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the server's role may send emails with attachments", () => {
  const setup = readFileSync(new URL("../scripts/aws_setup.py", import.meta.url), "utf8");
  const sending = readFileSync(new URL("../server/outside.mjs", import.meta.url), "utf8");
  assert.match(sending, /Raw: \{ Data/, "the server sends raw emails");
  const ses = setup.match(/identity\/\{DOMAIN\}", "Action": \[([^\]]*)\]/)?.[1] ?? "";
  assert.match(ses, /"ses:SendEmail"/);
  assert.match(ses, /"ses:SendRawEmail"/);
});
