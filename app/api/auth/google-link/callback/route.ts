import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { callbackInput, canonicalSecret, LINK_COOKIE, singleCookie, validBearer } from "@/lib/security/web-boundary";
import { linkBackend, linkingEnabled, protectedHeaders, result } from "@/lib/security/google-link-bff";
export const runtime="nodejs";
export async function GET(request:NextRequest) {
  if(!linkingEnabled())return new NextResponse(null,{status:404,headers:protectedHeaders});
  const raw=request.headers.get("cookie");
  const token=singleCookie(raw,SERVER_CONFIG.sessionCookieName), browser=singleCookie(raw,LINK_COOKIE);
  // Do not refresh or replay a callback; authentication is bound to the original family.
  if(!validBearer(token)||!canonicalSecret(browser))return result("session");
  const input=callbackInput(request.nextUrl.searchParams);
  if(!input || request.nextUrl.search.length>16384 || new TextEncoder().encode(JSON.stringify(input)).length>8192) return result("cancelled");
  try {const upstream=await linkBackend("callback",token,JSON.stringify(input),browser);
    await upstream.body?.cancel();
    if(upstream.status===204 && !upstream.headers.has("location"))return result("linked",true);
    return result(upstream.status===401?"denied":"unavailable",true);
  } catch {return result("unavailable",true);}
}
