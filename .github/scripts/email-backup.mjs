// Emails one encrypted backup file to the account owner through Resend.
// Runs from backup.yml, which keeps the file as a workflow artifact instead
// if this fails.
//
// Usage: node email-backup.mjs <file>
// Env:   EXPORT_EMAIL    where it's sent (shared with weekly-export.yml)
//        RESEND_API_KEY  Resend key, as used by the reminder emails
//        EXPORT_FROM     optional sender, e.g. "Lauva <backup@your-domain>"

import { appendFile, readFile } from "node:fs/promises";
import { basename } from "node:path";

// Resend caps an email at 40 MB once attachments are base64-encoded.
const MAX_BYTES = 28 * 1024 * 1024;

const path = process.argv[2];
const { EXPORT_EMAIL, RESEND_API_KEY, EXPORT_FROM } = process.env;
if (!path) throw new Error("Usage: node email-backup.mjs <file>");
if (!EXPORT_EMAIL || !RESEND_API_KEY) throw new Error("EXPORT_EMAIL and RESEND_API_KEY must both be set.");

const file = await readFile(path);
const name = basename(path);
if (file.length > MAX_BYTES) throw new Error(`${name} is ${Math.round(file.length / 1024 / 1024)} MB, over the email attachment limit.`);

const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    from: EXPORT_FROM || "Lauva <onboarding@resend.dev>",
    to: [EXPORT_EMAIL],
    subject: `Lauva database backup · ${name.replace(/^lauva-db-|\.tar\.gz\.gpg$/g, "")}`,
    text: `Last night's full database backup is attached, encrypted with your backup passphrase. To open it: "gpg -d ${name} | tar -xz". Restoring is described under Database backups in docs/architecture.md.`,
    attachments: [{ filename: name, content: file.toString("base64") }],
  }),
});
if (!res.ok) throw new Error(`Sending the email failed: ${res.status} ${await res.text()}`);
console.log(`Emailed ${name} (${Math.round(file.length / 1024)} KB).`);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, "sent=true\n");
