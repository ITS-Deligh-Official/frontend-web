"use client";

import DashboardShell from "@/components/dashboard/DashboardShell";
import { DASHBOARD_CONFIG } from "@/data/dashboardNav";

export default function InstitutionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      navItems={DASHBOARD_CONFIG.institution.nav}
      workspaceLabel={DASHBOARD_CONFIG.institution.label}
      workspaceEyebrow={DASHBOARD_CONFIG.institution.eyebrow}
      profileHref="/institution/profile"
      notificationsHref="/institution/notifications"
    >
      {children}
    </DashboardShell>
  );
}
