import { mkdir, writeFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { ingestPortal } from "@/agents/portal";
import { errorMessage } from "@/agents/log";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors });
}

/** Called by the Saathi browser extension with the text of a portal page the student is viewing. */
export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Missing sync token" }, { status: 401, headers: cors });
  const user = await db.query.users.findFirst({ where: eq(users.syncToken, token) });
  if (!user) return NextResponse.json({ error: "Invalid sync token" }, { status: 401, headers: cors });

  const body = (await req.json().catch(() => null)) as { url?: string; title?: string; text?: string } | null;
  if (!body?.text || body.text.length < 40) {
    return NextResponse.json({ error: "Page text is empty" }, { status: 400, headers: cors });
  }
  if (process.env.NODE_ENV === "development") {
    // Keep the last synced page locally (portal-pages/ is gitignored) to debug what the portal sends.
    await mkdir("portal-pages", { recursive: true });
    await writeFile("portal-pages/last.txt", [body.title ?? "", body.url ?? "", "", body.text].join("\n")).catch(() => {});
  }
  try {
    const r = await ingestPortal(user.email, { url: body.url, title: body.title, text: body.text });
    return NextResponse.json({ ok: true, ...r }, { headers: cors });
  } catch (err) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500, headers: cors });
  }
}
