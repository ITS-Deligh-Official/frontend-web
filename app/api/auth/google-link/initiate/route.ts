import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { boundedBody, LINK_COOKIE, LINK_ORIGIN, linkLocation, normalizedHandoff, singleCookie, validBearer } from "@/lib/security/web-boundary";
import { linkBackend, linkingEnabled, protectedHeaders, result } from "@/lib/security/google-link-bff";
export const runtime="nodejs";
export async function POST(request:NextRequest) {
  if(!linkingEnabled()) return new NextResponse(null,{status:404,headers:protectedHeaders});
  if(request.headers.get("origin")!==LINK_ORIGIN || request.nextUrl.search || !/^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")??"") || ![null,"identity"].includes(request.headers.get("content-encoding"))) return new NextResponse(null,{status:403,headers:protectedHeaders});
  const token=singleCookie(request.headers.get("cookie"),SERVER_CONFIG.sessionCookieName);
  if(!validBearer(token))return result("session");
  // Existing or malformed binding: do not overwrite an in-flight browser operation.
  if((request.headers.get("cookie")??"").split(";").some(p=>p.trim().split("=")[0].trim()===LINK_COOKIE)) return result("pending");
  try {
    const form=new URLSearchParams(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,1024)));
    const password=form.get("password");
    if([...form.keys()].length!==1 || !password || new TextEncoder().encode(password).length>72) return result("invalid");
    const upstream=await linkBackend("initiate",token,password);
    if(upstream.status!==303) { await upstream.body?.cancel(); return result(upstream.status===429?"limited":upstream.status===401||upstream.status===403?"denied":"unavailable"); }
    const location=linkLocation(upstream.headers.get("location"));
    const binding=normalizedHandoff(upstream.headers.get("set-cookie"));
    await upstream.body?.cancel();
    if(!location||!binding)return result("unavailable");
    const response=NextResponse.redirect(location,{status:303,headers:protectedHeaders});
    response.cookies.set(LINK_COOKIE,binding,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:300});
    return response;
  } catch {return result("unavailable");}
}
