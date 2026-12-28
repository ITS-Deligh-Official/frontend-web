import Link from "next/link";

export const dynamic="force-dynamic";
export const metadata={title:"Choose your Campus role",referrer:"no-referrer" as const};
const roles=[
  ["STUDENT","Student","Join learning and request enrollment into authorized batches."],
  ["TRAINER","Trainer","Create your trainer profile. Batch permissions and approval are separate."],
  ["RECRUITER","Recruiter","Access recruitment features subject to candidate privacy."],
  ["INSTITUTION","Institution","Submit a verified request for review. No institution access is granted automatically."],
] as const;
export default async function Page({searchParams}:{searchParams:Promise<{reason?:string}>}) {
  const {reason}=await searchParams;
  return <main className="mx-auto max-w-xl px-4 py-12"><section className="rounded-xl border border-grey-20 bg-white p-6 space-y-5">
    <h1 className="text-2xl font-semibold text-primary">{reason==="institution_received"?"Institution request received":"Choose your Campus role"}</h1>
    {reason==="institution_received"?<><p role="status">Your verified contact request is recorded for review. An authorized operator must complete institution onboarding before access is available. If you do not already have a Campus account, register and verify the same email address. Your enquiry does not itself grant the Institution role.</p><div className="flex flex-wrap gap-4"><Link href="/signup" className="text-secondary underline">Register a Campus account</Link><Link href="/login" className="text-secondary underline">Return to login</Link></div></>:
    <><p className="text-sm text-grey-60">Select your intended role, then confirm your Google account. Your verified name and email will be used; you can add your phone number in your profile. No role is selected automatically.</p>
      <form method="get" action="/api/auth/google" className="space-y-4">
      <fieldset className="grid gap-3"><legend className="sr-only">Account role</legend>{roles.map(([role,label,description])=><label key={role} className="flex items-start gap-3 rounded-lg border border-grey-20 px-4 py-3 hover:border-secondary"><input type="radio" name="signupRole" value={role} required className="mt-1"/><span><strong className="text-primary">{label}</strong><span className="block text-sm text-grey-60">{description}</span></span></label>)}</fieldset>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="termsAccepted" value="true" required className="mt-1"/><span>I agree to the <Link href="/terms" className="underline">Terms of Use</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.</span></label>
      <button type="submit" className="w-full rounded-lg bg-secondary px-4 py-3 font-semibold text-white">Continue with Google</button></form>
      <Link href="/login" className="text-secondary underline">Already registered? Sign in</Link>
    </>}
  </section></main>;
}
