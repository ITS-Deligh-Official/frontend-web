import { NextRequest } from "next/server";
import { googleLoginRedirect } from "@/lib/security/google-login-bff";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export function GET(request: NextRequest) {return googleLoginRedirect(request,false);}
