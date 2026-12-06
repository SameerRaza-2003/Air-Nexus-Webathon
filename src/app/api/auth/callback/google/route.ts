import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { decodeJwt } from "jose";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { appUrl, exchangeCode } from "@/lib/google/auth";
import { createSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const jar = await cookies();
  const expected = jar.get("janus_oauth_state")?.value;
  jar.delete("janus_oauth_state");

  if (url.searchParams.get("error")) return NextResponse.redirect(`${appUrl()}/?error=denied`);
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) {
    return NextResponse.redirect(`${appUrl()}/?error=state`);
  }

  const tokens = await exchangeCode(code);
  const claims = decodeJwt(tokens.id_token ?? "") as { email?: string; name?: string; picture?: string };
  if (!claims.email) return NextResponse.redirect(`${appUrl()}/?error=email`);

  const email = claims.email.toLowerCase();
  const values = {
    name: claims.name ?? email.split("@")[0],
    image: claims.picture ?? null,
    accessToken: tokens.access_token,
    accessExpires: Date.now() + tokens.expires_in * 1000,
    ...(tokens.refresh_token ? { refreshToken: tokens.refresh_token } : {}),
  };

  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing) {
    await db.update(users).set(values).where(eq(users.email, email));
  } else {
    await db.insert(users).values({
      email,
      domain: email.split("@")[1],
      syncToken: crypto.randomUUID().replace(/-/g, ""),
      ...values,
    });
  }

  await createSession(email);
  return NextResponse.redirect(`${appUrl()}/today`);
}
