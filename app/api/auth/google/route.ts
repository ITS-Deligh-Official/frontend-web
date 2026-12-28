import { NextResponse } from "next/server";
import { publicOrigin } from "@/lib/security/web-boundary";
export const dynamic="force-dynamic";
export async function GET(request: Request) {
  const origin=publicOrigin(process.env.FRONTEND_ORIGIN);
  if(!origin)return new NextResponse(null,{status:503,headers:{"Cache-Control":"no-store"}});
  const url=new URL("/api/oauth2/authorization/google",origin);
  const roles=new URL(request.url).searchParams.getAll("signupRole");
  if(roles.length>1 || (roles.length===1&&!["STUDENT","TRAINER","RECRUITER","INSTITUTION"].includes(roles[0])))
    return new NextResponse(null,{status:400,headers:{"Cache-Control":"no-store"}});
  if(roles.length===1){
    const accepted=new URL(request.url).searchParams.getAll("termsAccepted");
    if(accepted.length!==1||accepted[0]!=="true")return new NextResponse(null,{status:400,headers:{"Cache-Control":"no-store"}});
    url.searchParams.set("signupRole",roles[0]);
    url.searchParams.set("termsAccepted","true");
  }
  return NextResponse.redirect(url,{headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
