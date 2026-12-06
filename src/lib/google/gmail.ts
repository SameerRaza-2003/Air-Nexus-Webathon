import "server-only";
import { gfetch } from "./auth";

const BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

type Part = { mimeType: string; filename?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] };
type Message = { id: string; threadId: string; internalDate: string; snippet: string; payload: Part };

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");

export async function searchMessages(email: string, q: string, max = 25) {
  const r = await gfetch<{ messages?: { id: string; threadId: string }[] }>(
    email,
    `${BASE}/messages?q=${encodeURIComponent(q)}&maxResults=${max}`,
  );
  return r.messages ?? [];
}

function collectText(part: Part, out: { plain: string[]; html: string[] }) {
  if (part.body?.data && !part.filename) {
    if (part.mimeType === "text/plain") out.plain.push(fromB64url(part.body.data));
    else if (part.mimeType === "text/html") out.html.push(fromB64url(part.body.data));
  }
  part.parts?.forEach((p) => collectText(p, out));
}

function htmlToText(html: string) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/tr>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export async function getMessage(email: string, id: string) {
  const m = await gfetch<Message>(email, `${BASE}/messages/${id}?format=full`);
  const headers = Object.fromEntries((m.payload.headers ?? []).map((h) => [h.name.toLowerCase(), h.value]));
  const out = { plain: [] as string[], html: [] as string[] };
  collectText(m.payload, out);
  const body = out.plain.join("\n").trim() || htmlToText(out.html.join("\n"));
  return {
    id: m.id,
    threadId: m.threadId,
    receivedAt: Number(m.internalDate),
    from: headers["from"] ?? "",
    subject: headers["subject"] ?? "(no subject)",
    messageId: headers["message-id"],
    body,
    snippet: m.snippet,
  };
}

function encodeHeader(v: string) {
  return /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v).toString("base64")}?=`;
}

export async function sendMail(
  email: string,
  opts: {
    to: string;
    subject: string;
    text?: string;
    html?: string;
    attachment?: { filename: string; mimeType: string; base64: string };
    threadId?: string;
    inReplyTo?: string;
  },
) {
  const boundary = `janus_${crypto.randomUUID()}`;
  const alt = `alt_${crypto.randomUUID()}`;
  const lines: string[] = [
    `To: ${opts.to}`,
    `Subject: ${encodeHeader(opts.subject)}`,
    "MIME-Version: 1.0",
    ...(opts.inReplyTo ? [`In-Reply-To: ${opts.inReplyTo}`, `References: ${opts.inReplyTo}`] : []),
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    "",
    `--${alt}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(opts.text ?? htmlToText(opts.html ?? "")).toString("base64"),
  ];
  if (opts.html) {
    lines.push(`--${alt}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(opts.html).toString("base64"));
  }
  lines.push(`--${alt}--`);
  if (opts.attachment) {
    lines.push(
      `--${boundary}`,
      `Content-Type: ${opts.attachment.mimeType}; name="${opts.attachment.filename}"`,
      `Content-Disposition: attachment; filename="${opts.attachment.filename}"`,
      "Content-Transfer-Encoding: base64",
      "",
      opts.attachment.base64.replace(/(.{76})/g, "$1\r\n"),
    );
  }
  lines.push(`--${boundary}--`);
  return gfetch<{ id: string }>(email, `${BASE}/messages/send`, {
    method: "POST",
    body: JSON.stringify({ raw: b64url(lines.join("\r\n")), ...(opts.threadId ? { threadId: opts.threadId } : {}) }),
  });
}
