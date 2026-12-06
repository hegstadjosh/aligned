import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCanonicalOrigin, OAUTH_STATE_COOKIE } from "@/server/auth";

export async function GET(req: Request) {
  const clientId = process.env.AUTH_GOOGLE_ID;
  if (!clientId) {
    return NextResponse.redirect(new URL("/studio?authError=google_unconfigured", getCanonicalOrigin(req)));
  }

  const url = new URL(req.url);
  const returnTo = url.searchParams.get("returnTo") || "/studio";
  const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/studio";

  const origin = getCanonicalOrigin(req);
  const redirectUri = `${origin}/api/auth/callback/google`;
  const state = randomBytes(16).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  res.cookies.set(OAUTH_STATE_COOKIE, JSON.stringify({ state, returnTo: safeReturnTo }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}
