import AdminInvitations from "@/components/super-admin/AdminInvitations";
import CampusControlV2 from "@/components/super-admin/CampusControlV2";

export default function Page() {
  return <div className="space-y-6"><CampusControlV2 section="admins" /><AdminInvitations /></div>;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
