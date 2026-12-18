import { WorkspaceNotifications } from "@/components/dashboard/WorkspaceAccount";

export default function Page() {
  return <WorkspaceNotifications role="admin" />;
}

export const dynamic = "force-dynamic";