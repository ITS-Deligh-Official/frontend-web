import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { publicOrigin } from "@/lib/security/web-boundary";

export async function googleLoginRedirect(request: NextRequest, callback: boolean) {
  const origin = publicOrigin(process.env.FRONTEND_ORIGIN);
  if (!origin) return new NextResponse(null, {status:503});
  const fail = () => NextResponse.redirect(new URL("/login?error=oauth_failed", origin),
    {headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
  if (process.env.CAMPUS_GOOGLE_LOGIN_ENABLED !== "true") return fail();
  const path = callback ? "/login/oauth2/code/google" : "/oauth2/authorization/google";
  const root = SERVER_CONFIG.backendApiUrl.replace(/\/$/, "");
  if (!root.endsWith("/api")) return fail();
  const upstreamUrl = new URL(root + path);
  if (callback) {
    const keys = [...request.nextUrl.searchParams.keys()];
    if (keys.some(k=>!["code","state","scope","authuser","prompt","hd","iss","error","error_description","error_uri"].includes(k))
        || new Set(keys).size!==keys.length || request.nextUrl.search.length>12000) return fail();
    const state=request.nextUrl.searchParams.get("state");
    if (!state || state.length>1024) return fail();
    upstreamUrl.search=request.nextUrl.search;
  } else if (request.nextUrl.search) return fail();
  const headers = new Headers();
  // OAuth's temporary server session only, not user bearer or refresh cookies.
  const session = request.cookies.get("JSESSIONID")?.value;
  if (session && /^[A-Za-z0-9._-]{1,256}$/.test(session)) headers.set("Cookie","JSESSIONID="+session);
  const publicUrl=new URL(origin);
  headers.set("X-Forwarded-Proto",publicUrl.protocol.slice(0,-1));
  headers.set("X-Forwarded-Host",publicUrl.host);
  headers.set("X-Forwarded-Port",publicUrl.port || "443");
  try {
    const upstream=await fetch(upstreamUrl,{headers,redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(15000)});
    if (![301,302,303,307,308].includes(upstream.status)) return fail();
    const loc=upstream.headers.get("Location");
    if (!loc) return fail();
    const dst=new URL(loc,origin);
    if (dst.username||dst.password||dst.hash) return fail();
    if (!callback) {
      if (dst.origin!=="https://accounts.google.com"||dst.pathname!=="/o/oauth2/v2/auth"
          ||dst.searchParams.get("redirect_uri")!==origin+"/api/login/oauth2/code/google"
          ||dst.searchParams.get("response_type")!=="code"||!dst.searchParams.has("state")) return fail();
    } else if (dst.origin!==origin||!["/api/auth/oauth2/callback","/login"].includes(dst.pathname)) return fail();
    const response=NextResponse.redirect(dst,{headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
    const allowed=new Set(callback?["JSESSIONID",SERVER_CONFIG.sessionCookieName,SERVER_CONFIG.refreshCookieName]:["JSESSIONID"]);
    for(const raw of upstream.headers.getSetCookie()) {
      const first=raw.split(";")[0];
      const idx=first.indexOf("=");
      if(idx<1||!allowed.has(first.slice(0,idx))) continue;
      // Preserve cookie deletion, TTL, and server value; enforce host-only secure cookies.
      const attrs=raw.split(";").slice(1).map(x=>x.trim());
      const safe=attrs.filter(x=>/^(max-age|expires)=/i.test(x));
      response.headers.append("Set-Cookie",[first,"Path=/","Secure","HttpOnly","SameSite=Lax",...safe].join("; "));
    }
    return response;
  } catch { return fail(); }
}
