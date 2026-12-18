"use client";

import { Users } from "lucide-react";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { DASHBOARD_CONFIG } from "@/data/dashboardNav";
export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = DASHBOARD_CONFIG.super_admin;
  return (
    <DashboardShell
      navItems={[...config.nav.slice(0,1), { href: "/super-admin/members", label: "Members", icon: Users, permission: "user:manage" }, ...config.nav.slice(1)]}
      workspaceLabel={config.label}
      workspaceEyebrow={config.eyebrow}
      profileHref={config.profileHref}
      notificationsHref={config.notificationsHref}
    >
      {children}
    </DashboardShell>
  );
}
