import type { LucideIcon } from "lucide-react";
import {
  Home,
  LayoutGrid,
  BookOpen,
  ClipboardList,
  Briefcase,
  Building2,
  ShieldCheck,
  UserCog,
  CreditCard,
  ChartNoAxesCombined,
  Settings2,
  ScrollText,
  SlidersHorizontal,
  Users,
  Layers3,
  BadgeCheck,
  FileCheck2,
  Scale,
  WalletCards,
  LibraryBig,
  Settings,
  CalendarDays,
  UsersRound,
  ClipboardCheck,
} from "lucide-react";
import type { SystemRole } from "@/types/auth";

export type DashboardRole = Exclude<SystemRole, "user">;
export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
}
export interface DashboardDefinition {
  label: string;
  eyebrow: string;
  nav: readonly NavItem[];
  profileHref: string;
  notificationsHref: string;
}

/**
 * Navigation follows the Vision Handbook stakeholder model:
 * Admin = operational governance; Super Admin = platform-wide governance.
 * Permission strings are UI metadata only; Spring Security must enforce them.
 */
export const DASHBOARD_CONFIG: Readonly<
  Record<DashboardRole, DashboardDefinition>
> = Object.freeze({
  super_admin: {
    label: "Super Admin",
    eyebrow: "Platform control",
    profileHref: "/super-admin/profile",
    notificationsHref: "/super-admin/notifications",
    nav: [
      {
        label: "Overview",
        href: "/super-admin",
        icon: LayoutGrid,
        permission: "platform:read",
      },
      {
        label: "Organizations",
        href: "/super-admin/organizations",
        icon: Building2,
        permission: "organization:manage",
      },
      {
        label: "Roles & permissions",
        href: "/super-admin/roles",
        icon: ShieldCheck,
        permission: "role:manage",
      },
      {
        label: "Manage admins",
        href: "/super-admin/admins",
        icon: UserCog,
        permission: "admin:manage",
      },
      {
        label: "Subscriptions",
        href: "/super-admin/subscriptions",
        icon: CreditCard,
        permission: "subscription:manage",
      },
      {
        label: "Platform analytics",
        href: "/super-admin/analytics",
        icon: ChartNoAxesCombined,
        permission: "analytics:read",
      },
      {
        label: "System configuration",
        href: "/super-admin/system",
        icon: Settings2,
        permission: "system:manage",
      },
      {
        label: "Audit logs",
        href: "/super-admin/audit-logs",
        icon: ScrollText,
        permission: "audit:read",
      },
      {
        label: "Platform configuration",
        href: "/super-admin/platform",
        icon: SlidersHorizontal,
        permission: "platform:manage",
      },
    ],
  },
  admin: {
    label: "Admin",
    eyebrow: "Learning operations",
    profileHref: "/admin/profile",
    notificationsHref: "/admin/notifications",
    nav: [
      {
        label: "Overview",
        href: "/admin",
        icon: LayoutGrid,
        permission: "dashboard:read",
      },



      { label: "Institution approvals", href: "/admin/institutions", icon: Building2, permission: "governance:institution:review" },
      {
        label: "Course approval",
        href: "/admin/course-approvals",
        icon: BadgeCheck,
        permission: "course:approve",
      },

      {
        label: "Appeal review",
        href: "/admin/appeals",
        icon: Scale,
        permission: "appeal:review",
      },
      {
        label: "Reports & analytics",
        href: "/admin/reports",
        icon: ChartNoAxesCombined,
        permission: "report:read",
      },



    ],
  },
  student: {
    label: "Student",
    eyebrow: "Learning workspace",
    profileHref: "/student/profile",
    notificationsHref: "/student/notifications",
    nav: [

      { label: "Dashboard", href: "/student/dashboard", icon: LayoutGrid, permission: "dashboard:read" },
      { label: "Learning", href: "/student/learning", icon: BookOpen, permission: "student:course:read" },
      { label: "Campus Batches", href: "/student/batches", icon: CalendarDays, permission: "student:enrollment:read" },
      { label: "Institutions", href: "/student/institutions", icon: Building2, permission: "student:institution:membership" },
      { label: "Assessment", href: "/student/assessment", icon: ClipboardList, permission: "assessment:read" },
      { label: "Career", href: "/student/career", icon: Briefcase, permission: "student:career:read" },
      {
        label: "Recruitment Privacy",
        href: "/student/recruitment-privacy",
        icon: ShieldCheck,
        permission: "student:profile:manage",
      },
    ],
  },
  trainer: {
    label: "Trainer",
    eyebrow: "Trainer workspace",
    profileHref: "/trainer/profile",
    notificationsHref: "/trainer/notifications",
    nav: [
      {
        label: "Dashboard",
        href: "/trainer/dashboard",
        icon: LayoutGrid,
        permission: "dashboard:read",
      },
      {
        label: "My Batches",
        href: "/trainer/batches",
        icon: UsersRound,
        permission: "batch:read",
      },
      {
        label: "Courses",
        href: "/trainer/courses",
        icon: BookOpen,
        permission: "trainer:course:read",
      },
      {
        label: "Live Classes",
        href: "/trainer/live-classes",
        icon: CalendarDays,
        permission: "trainer:session:read",
      },
      {
        label: "Student",
        href: "/trainer/students",
        icon: UsersRound,
        permission: "trainer:student:read",
      },
      {
        label: "Assessment",
        href: "/trainer/assessments",
        icon: ClipboardCheck,
        permission: "assessment:read",
      },
      {
        label: "Reports",
        href: "/trainer/reports",
        icon: ChartNoAxesCombined,
        permission: "trainer:report:read",
      },
    ],
  },
  institution: {
    label: "Institution",
    eyebrow: "Institution workspace",
    profileHref: "/institution/profile",
    notificationsHref: "/institution/notifications",
    nav: [

      { label: "Dashboard", href: "/institution/dashboard", icon: LayoutGrid, permission: "institution:roster:read" },

    ],
  },
  recruiter: {
    label: "Recruiter",
    eyebrow: "Recruiter workspace",
    profileHref: "/recruiter/profile",
    notificationsHref: "/recruiter/notifications",
    nav: [

      {
        label: "Dashboard",
        href: "/recruiter/dashboard",
        icon: LayoutGrid,
        permission: "dashboard:read",
      },
      {
        label: "Talent Directory",
        href: "/recruiter/talent",
        icon: UsersRound,
        permission: "recruiter:talent:read",
      },
      {
        label: "Shortlisted Candidates",
        href: "/recruiter/shortlists",
        icon: ClipboardList,
        permission: "recruiter:shortlist:read",
      },
      {
        label: "Job Management",
        href: "/recruiter/jobs",
        icon: Briefcase,
        permission: "recruiter:job:read",
      },
      {
        label: "Recruitment Pipeline",
        href: "/recruiter/pipeline",
        icon: Layers3,
        permission: "recruiter:pipeline:read",
      },
      {
        label: "Reports & Analytics",
        href: "/recruiter/reports",
        icon: ChartNoAxesCombined,
        permission: "recruiter:report:read",
      },
    ],
  },
});

export const DASHBOARD_NAV = Object.fromEntries(
  Object.entries(DASHBOARD_CONFIG).map(([role, value]) => [role, value.nav]),
) as Record<DashboardRole, readonly NavItem[]>;
export const ROLE_LABEL = Object.fromEntries(
  Object.entries(DASHBOARD_CONFIG).map(([role, value]) => [role, value.label]),
) as Record<DashboardRole, string>;
