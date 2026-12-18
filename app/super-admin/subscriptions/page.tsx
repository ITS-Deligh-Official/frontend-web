import CampusControlV2 from "@/components/super-admin/CampusControlV2";

export default function Page() {
  return <CampusControlV2 section="subscriptions" />;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
