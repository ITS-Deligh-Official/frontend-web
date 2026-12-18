import Link from "next/link";
import { linkingEnabled } from "@/lib/security/google-link-bff";
import { headers } from "next/headers";
import { SERVER_CONFIG } from "@/lib/config/server";
import { singleCookie, validBearer } from "@/lib/security/web-boundary";
export const dynamic="force-dynamic";
export const metadata={title:"Google account security | Deligh Campus",referrer:"no-referrer" as const};
const messages:Record<string,string>={linked:"The linking flow returned a success result. Verify the linked account by signing in with Google.",session:"Your session is unavailable. Sign in again and restart the operation.",pending:"An existing linking request is pending. Complete it or allow five minutes for the browser binding to expire.",invalid:"Enter your current password (maximum 72 UTF-8 bytes).",limited:"Too many attempts. Try again later.",denied:"The request was not authorized. Check your account eligibility and password.",unavailable:"Account linking could not be confirmed. Do not repeat a callback; start again when the service is available.",cancelled:"Google authorization was cancelled or invalid. A pending browser binding may remain for up to five minutes."};
export default async function Page({searchParams}:{searchParams:Promise<{result?:string|string[]}>}) {
  const query=await searchParams;
  const status=typeof query.result==="string"&&Object.prototype.hasOwnProperty.call(messages,query.result)?query.result:"";
  const token=singleCookie((await headers()).get("cookie"),SERVER_CONFIG.sessionCookieName);
  const enabled=linkingEnabled()&&validBearer(token);
  return <main className="mx-auto max-w-xl space-y-5 px-4 py-12"><section className="rounded-xl border border-grey-20 bg-white p-6 space-y-4"><h1 className="text-2xl font-semibold text-primary">Google account security</h1><p className="text-sm text-grey-60">Connect an eligible existing account using your current password and Google consent. This does not create a second Campus account.</p>{status&&<p role="status" className="rounded-lg bg-grey-5 p-3 text-sm">{messages[status]}</p>}{enabled&&status!=="linked"?<form action="/api/auth/google-link/initiate" method="post" className="space-y-3"><label htmlFor="link-password" className="block text-sm font-semibold">Current password</label><input id="link-password" name="password" type="password" autoComplete="current-password" required maxLength={72} className="w-full rounded-lg border border-grey-30 p-3"/><button type="submit" className="rounded-lg bg-secondary px-4 py-2 font-semibold text-white">Continue to Google</button></form>:!enabled?<p className="text-sm text-grey-60">Linking is unavailable until secure deployment is enabled and you have a signed-in session.</p>:null}<div className="flex gap-4 text-sm"><Link href="/" className="underline">Campus home</Link><Link href="/api/auth/oauth2/callback" prefetch={false} className="underline">Return to workspace</Link></div></section></main>;
}
