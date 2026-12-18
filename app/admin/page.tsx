import AdminOverview from "@/components/dashboard/AdminOverview";
import { DASHBOARD_CONFIG } from "@/data/dashboardNav";
export default function AdminPage() {
  return <AdminOverview config={DASHBOARD_CONFIG.admin} />;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
