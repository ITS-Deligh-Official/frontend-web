import Link from "next/link";
import CampusControlV2 from "@/components/super-admin/CampusControlV2";

export default function Page() {
  return <><Link href="/super-admin/institution-requests" className="mb-4 inline-block text-secondary underline">Institution onboarding requests</Link><CampusControlV2 section="organizations" /></>;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
