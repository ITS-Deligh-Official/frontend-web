import { NextResponse } from "next/server";
import { publicOrigin } from "@/lib/security/web-boundary";
export const dynamic="force-dynamic";
export async function GET() {
  const origin=publicOrigin(process.env.FRONTEND_ORIGIN);
  if(!origin)return new NextResponse(null,{status:503,headers:{"Cache-Control":"no-store"}});
  return NextResponse.redirect(new URL("/api/oauth2/authorization/google",origin),{headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
