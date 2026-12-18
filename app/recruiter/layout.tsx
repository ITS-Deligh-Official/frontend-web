"use client";

import DashboardShell from "@/components/dashboard/DashboardShell";
import { DASHBOARD_CONFIG } from "@/data/dashboardNav";

export default function RecruiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell
      navItems={DASHBOARD_CONFIG.recruiter.nav}
      workspaceLabel={DASHBOARD_CONFIG.recruiter.label}
      workspaceEyebrow={DASHBOARD_CONFIG.recruiter.eyebrow}
      profileHref="/recruiter/profile"
      notificationsHref="/recruiter/notifications"
    >
      {children}
    </DashboardShell>
  );
}
