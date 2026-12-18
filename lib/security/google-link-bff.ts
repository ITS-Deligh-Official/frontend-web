import "server-only";
import { NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { LINK_ORIGIN, LINK_COOKIE, LINK_RESULT, publicOrigin } from "./web-boundary";
export const protectedHeaders = {"Cache-Control":"no-store", "Pragma":"no-cache", "Referrer-Policy":"no-referrer", "X-Content-Type-Options":"nosniff"};
export function linkingEnabled(): boolean {
  return process.env.DELIGH_GOOGLE_LINK_ENABLED === "true" && publicOrigin(process.env.FRONTEND_ORIGIN)===LINK_ORIGIN && SERVER_CONFIG.cookieSecure;
}
export function result(status: string, clear=false): NextResponse {
  const response=NextResponse.redirect(new URL(`${LINK_RESULT}?result=${status}`,LINK_ORIGIN),{status:303,headers:protectedHeaders});
  if(clear) response.cookies.set(LINK_COOKIE,"",{secure:true,httpOnly:true,sameSite:"lax",path:"/",maxAge:0});
  return response;
}
export async function linkBackend(action:"initiate"|"callback",token:string,body:string,browser?:string): Promise<Response> {
  const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),SERVER_CONFIG.requestTimeoutMs);
  try {return await fetch(`${SERVER_CONFIG.backendApiUrl}/v1/users/me/google-link/${action}`,{
    method:"POST",redirect:"manual",cache:"no-store",signal:controller.signal,
    headers:{Origin:LINK_ORIGIN,Authorization:`Bearer ${token}`,"Content-Type":action==="initiate"?"text/plain; charset=UTF-8":"application/json",Accept:"application/json",...(browser?{Cookie:`${LINK_COOKIE}=${browser}`}:{})},body,
  });} finally {clearTimeout(timeout);}
}
