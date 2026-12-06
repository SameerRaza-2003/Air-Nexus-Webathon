import { NextResponse } from "next/server";
import { destroySession } from "@/lib/session";
import { appUrl } from "@/lib/google/auth";

export async function GET() {
  await destroySession();
  return NextResponse.redirect(`${appUrl()}/`);
}
