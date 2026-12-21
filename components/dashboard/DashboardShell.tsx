"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";

import DashboardSidebar from "./DashboardSidebar";
import DashboardTopbar from "./DashboardTopbar";

import {
  DASHBOARD_CONFIG,
  type DashboardRole,
  type NavItem,
} from "@/data/dashboardNav";

import {
  WORKSPACE_ROLES,
} from "@/services/workspace-access.service";

import {
  useWorkspaceAccess,
} from "@/hooks/useWorkspaceAccess";

function resolveWorkspace(
  profileHref: string,
): DashboardRole | null {
  return WORKSPACE_ROLES.find(
    role =>
      DASHBOARD_CONFIG[role].profileHref === profileHref,
  ) ?? null;
}

export default function DashboardShell({
  navItems,
  workspaceLabel,
  workspaceEyebrow,
  profileHref,
  notificationsHref,
  unreadCount,
  children,
}: {
  navItems: readonly NavItem[];
  workspaceLabel?: string;
  workspaceEyebrow?: string;
  profileHref: string;
  notificationsHref: string;
  unreadCount?: number;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pathname = usePathname();

  const role = resolveWorkspace(profileHref);

  const access = useWorkspaceAccess(role);

  const roleAssigned =
    role !== null &&
    access.data !== null &&
    Object.prototype.hasOwnProperty.call(
      access.data.permissionsByRole,
      role,
    );

  const institutionBlocked =
    role === "institution" &&
    access.data !== null &&
    !access.data.institutionAccessGranted;

  const verified =
    roleAssigned &&
    !access.loading &&
    !access.error;

  const permissions = new Set(
    verified && role
      ? access.data?.permissionsByRole[role] ?? []
      : [],
  );

  const visibleItems =
    verified && !institutionBlocked
      ? navItems.filter(
          item =>
            typeof item.permission === "string" &&
            permissions.has(item.permission),
        )
      : [];

  // Explicitly protect mapped navigation pages in the UI.
  // Backend authorization remains the security boundary.

  const matchedItem = [...navItems]
    .filter(
      item =>
        pathname === item.href ||
        pathname.startsWith(`${item.href}/`),
    )
    .sort((a, b) => b.href.length - a.href.length)
    .find(
      item =>
        item.href.split("/").filter(Boolean).length > 1 ||
        pathname === item.href,
    );

  const routePermissionDenied =
    matchedItem?.permission !== undefined &&
    !permissions.has(matchedItem.permission);

  const personalProfile =
    pathname === profileHref;

  const mayRender =
    verified &&
    (
      personalProfile ||
      (
        !institutionBlocked &&
        !routePermissionDenied
      )
    );

  const error =
    access.error ||
    (
      !access.loading &&
      access.data &&
      !roleAssigned
        ? "Your account does not have this workspace role."
        : ""
    );

  return (
    <div className="flex min-h-screen bg-grey-5">
      <DashboardSidebar
        items={visibleItems}
        label={workspaceLabel}
        eyebrow={workspaceEyebrow}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopbar
          onMenuClick={() => setSidebarOpen(true)}
          profileHref={profileHref}
          notificationsHref={notificationsHref}
          unreadCount={
            verified && !institutionBlocked
              ? unreadCount
              : undefined
          }
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {access.loading ? (
            <section
              role="status"
              className="rounded-xl border border-grey-20 bg-white p-6 text-sm text-grey-60"
            >
              Verifying workspace permissions...
            </section>
          ) : error ? (
            <section
              role="alert"
              className="space-y-4 rounded-xl border border-grey-20 bg-white p-6"
            >
              <h1 className="text-xl font-semibold text-primary">
                Workspace access unavailable
              </h1>

              <p className="text-sm text-grey-60">
                {error}
              </p>

              <button
                type="button"
                onClick={access.reload}
                className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white"
              >
                Retry verification
              </button>
            </section>
          ) : institutionBlocked && !personalProfile ? (
            <section className="rounded-xl border border-grey-20 bg-white p-6">
              <h1 className="text-xl font-semibold text-primary">
                Institution access restricted
              </h1>

              <p className="mt-3 text-sm leading-6 text-grey-60">
                Your institution authorization or approval
                is not currently active. Contact an authorized
                platform administrator.
              </p>

              <button
                type="button"
                onClick={access.reload}
                className="mt-4 rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold"
              >
                Verify again
              </button>
            </section>
          ) : routePermissionDenied && !personalProfile ? (
            <section
              role="alert"
              className="rounded-xl border border-grey-20 bg-white p-6"
            >
              <h1 className="text-xl font-semibold text-primary">
                Permission required
              </h1>

              <p className="mt-3 text-sm text-grey-60">
                This module is not included in your currently
                assigned workspace permissions.
              </p>

              <button
                type="button"
                onClick={access.reload}
                className="mt-4 rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold"
              >
                Refresh permissions
              </button>
            </section>
          ) : mayRender ? (
            <>
              {(role === "student" || role === "trainer" || role === "recruiter") && (personalProfile || pathname === `/${role}/dashboard`) && (
                <Link className="mb-4 inline-block text-sm font-medium text-secondary underline" href="/account-security/google">Google account security</Link>
              )}
              {children}
            </>
          ) : (
            <p role="alert" className="text-sm text-grey-60">
              Workspace access could not be established.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}