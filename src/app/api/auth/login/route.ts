import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authorizeUrl } from "@/lib/google/auth";

export async function GET() {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return new NextResponse("Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.", {
      status: 500,
    });
  }
  const state = crypto.randomUUID();
  (await cookies()).set("janus_oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(authorizeUrl(state));
}
