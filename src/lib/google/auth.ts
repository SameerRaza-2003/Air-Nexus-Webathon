import "server-only";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";

export const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
  "https://www.googleapis.com/auth/classroom.announcements.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
];

/** Public base URL. On Vercel a localhost APP_URL is ignored in favour of the production domain. */
export const appUrl = () => {
  const configured = process.env.APP_URL?.replace(/\/$/, "");
  const onVercel = process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (onVercel && (!configured || configured.includes("localhost"))) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return configured || "http://localhost:3000";
};
export const redirectUri = () => `${appUrl()}/api/auth/callback/google`;

export function authorizeUrl(state: string) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      ...body,
    }),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok) throw new Error(json.error_description ?? json.error ?? "Token request failed");
  return json;
}

export function exchangeCode(code: string) {
  return tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
}

export class GoogleAuthError extends Error {}

/** Returns a valid access token for the user, refreshing it when it is about to expire. */
export async function accessTokenFor(email: string): Promise<string> {
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) throw new GoogleAuthError("Unknown user");
  if (user.accessToken && user.accessExpires && user.accessExpires - Date.now() > 60_000) return user.accessToken;
  if (!user.refreshToken) throw new GoogleAuthError("Google access expired. Sign in again.");
  const t = await tokenRequest({ refresh_token: user.refreshToken, grant_type: "refresh_token" });
  await db
    .update(users)
    .set({ accessToken: t.access_token, accessExpires: Date.now() + t.expires_in * 1000 })
    .where(eq(users.email, email));
  return t.access_token;
}

export class GoogleApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Authenticated JSON fetch against a Google REST API. */
export async function gfetch<T>(email: string, url: string, init: RequestInit = {}): Promise<T> {
  const token = await accessTokenFor(email);
  const res = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.error?.message ?? msg;
    } catch {}
    throw new GoogleApiError(`${new URL(url).hostname}: ${msg}`, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
