import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getCanonicalOrigin,
  makeSessionToken,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  sessionCookieConfig,
  upsertGoogleUser,
} from "@/server/auth";

function errorRedirect(origin: string, code: string): NextResponse {
  const res = NextResponse.redirect(`${origin}/studio?authError=${encodeURIComponent(code)}`);
  res.cookies.delete(OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(req: Request) {
  const origin = getCanonicalOrigin(req);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error || !code || !state) {
    return errorRedirect(origin, "google_cancelled");
  }

  const jar = await cookies();
  const rawState = jar.get(OAUTH_STATE_COOKIE)?.value;
  let expectedState = "";
  let returnTo = "/studio";
  try {
    if (rawState) {
      const parsed = JSON.parse(rawState) as { state?: string; returnTo?: string };
      expectedState = parsed.state ?? "";
      if (parsed.returnTo && parsed.returnTo.startsWith("/") && !parsed.returnTo.startsWith("//")) {
        returnTo = parsed.returnTo;
      }
    }
  } catch {
    expectedState = "";
  }

  const expBuf = Buffer.from(expectedState);
  const gotBuf = Buffer.from(state);
  if (expBuf.length === 0 || expBuf.length !== gotBuf.length || !timingSafeEqual(expBuf, gotBuf)) {
    return errorRedirect(origin, "invalid_state");
  }

  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  if (!clientId || !clientSecret) {
    return errorRedirect(origin, "google_unconfigured");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${origin}/api/auth/callback/google`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return errorRedirect(origin, "token_exchange_failed");
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return errorRedirect(origin, "missing_access_token");
  }

  const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!userRes.ok) {
    return errorRedirect(origin, "userinfo_failed");
  }

  const profile = (await userRes.json()) as {
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  if (!profile.email || profile.email_verified !== true) {
    return errorRedirect(origin, "email_unverified");
  }

  const user = await upsertGoogleUser({
    email: profile.email,
    name: profile.name || profile.email.split("@")[0] || "Learner",
    avatarUrl: profile.picture ?? null,
  });

  const res = NextResponse.redirect(`${origin}${returnTo}`);
  res.cookies.delete(OAUTH_STATE_COOKIE);
  res.cookies.set(SESSION_COOKIE, makeSessionToken(user.id), sessionCookieConfig());
  return res;
}
