"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import AdminInvitations from "./AdminInvitations";
import InstitutionRepresentatives from "./InstitutionRepresentatives";
import RolePermissionEditor from "./RolePermissionEditor";
import { EDITABLE_ROLE_PERMISSIONS } from "@/lib/config/editable-role-permissions";
import {
  Activity, ArrowRight, Bell, Building2, CheckCircle2, ChevronLeft,
  ChevronRight, CreditCard, Database, FileClock, RefreshCcw,
  Search, Settings2, ShieldCheck, UserRound, Users, XCircle,
} from "lucide-react";

const ROOT = "/api/backend/v1/super-admin/control-v2";
const SECTIONS = {
  overview: { label: "Platform overview", description: "Live operational totals from the Deligh Campus database." },
  organizations: { label: "Organizations", description: "Manage organization identity and active/suspended state." },
  roles: { label: "Roles & permissions", description: "Inspect live role policies and backend permission assignments." },
  admins: { label: "Manage admins", description: "Invite new administrators and manage verified Admin access." },
  subscriptions: { label: "Subscriptions", description: "Review existing subscription records. Billing changes require separate approval controls." },
  analytics: { label: "Platform analytics", description: "Actual counts by role and lifecycle status. No sample data." },
  system: { label: "System diagnostics", description: "Non-sensitive database migration and control-plane health." },
  "audit-logs": { label: "Audit logs", description: "Recent security and administrative activity, newest first." },
  platform: { label: "Platform metadata", description: "Save non-sensitive operator metadata; not an enforcement-policy switch." },
  profile: { label: "My profile", description: "Maintain your identity display details. Email and privileges are read-only." },
  notifications: { label: "Notifications", description: "Your account notifications and read state." },
} as const;
export type CampusControlSection = keyof typeof SECTIONS;

type Item = Record<string, unknown>;
type ApiEnvelope<T> = { success?: boolean; data?: T; message?: string };

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Unable to complete this request.";
}
async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`${ROOT}${path}`, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (response.status === 401) throw new Error("Your session expired. Please log in again.");
  if (response.status === 403) throw new Error("This action is not authorized for your account.");
  if (!response.ok || !result?.success) throw new Error(result?.message || `Request failed (${response.status}).`);
  return result.data as T;
}
function text(value: unknown) { return value == null ? "—" : String(value); }
function date(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}
function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}
function Field({ label, value, setValue, type = "text", hint, maxLength }: {
  label: string; value: string; setValue: (value: string) => void;
  type?: string; hint?: string; maxLength?: number;
}) {
  return <label className="block text-sm font-medium text-slate-700">
    {label}
    <input className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
      type={type} value={value} onChange={(e) => setValue(e.target.value)} maxLength={maxLength} autoComplete="off" />
    {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
  </label>;
}
function Action({ children, onClick, disabled = false, secondary = false, type = "button" }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; secondary?: boolean; type?: "submit" | "button";
}) {
  return <button type={type} disabled={disabled} onClick={onClick}
    className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${secondary ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50" : "bg-indigo-700 text-white hover:bg-indigo-800"}`}>
    {children}
  </button>;
}
function Table({ columns, rows }: { columns: { key: string; title: string; render?: (row: Item) => ReactNode }[]; rows: Item[] }) {
  return <div className="overflow-x-auto rounded-xl border border-slate-200">
    <table className="w-full min-w-[600px] border-collapse text-left text-sm">
      <thead className="bg-slate-50"><tr>{columns.map((col) => <th key={col.key} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold text-slate-600">{col.title}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map((row, i) => <tr key={String(row.id ?? i)} className="border-t border-slate-100 hover:bg-indigo-50/40">
        {columns.map((col) => <td key={col.key} className="px-4 py-3 align-top text-slate-800">{col.render ? col.render(row) : text(row[col.key])}</td>)}
      </tr>) : <tr><td className="px-4 py-8 text-center text-slate-500" colSpan={columns.length}>No records found.</td></tr>}</tbody>
    </table>
  </div>;
}
function StateTag({ value }: { value: unknown }) {
  const valueText = text(value);
  const good = ["active", "true", "success", "connected", "approved"].includes(valueText.toLowerCase());
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${good ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{valueText}</span>;
}
function Bars({ data, title }: { data: Item[]; title: string }) {
  const max = Math.max(1, ...data.map((r) => Number(r.total) || 0));
  return <Panel><h3 className="mb-5 font-semibold text-slate-900">{title}</h3>
    {data.length ? <div className="space-y-4">{data.map((row, i) => <div key={`${text(row.label)}-${i}`}>
      <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate text-slate-700">{text(row.label)}</span><span className="font-semibold tabular-nums text-slate-900">{text(row.total)}</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(0, (Number(row.total) || 0) / max * 100)}%` }} /></div>
    </div>)}</div> : <p className="text-sm text-slate-500">No records available.</p>}
  </Panel>;
}

export default function CampusControlV2({ section }: { section: CampusControlSection }) {
  const [value, setValue] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [orgName, setOrgName] = useState("");
  const [orgCode, setOrgCode] = useState("");
  const [editOrg, setEditOrg] = useState<Item | null>(null);
  const [representativeOrgId, setRepresentativeOrgId] = useState<string | null>(null);
  const [permissionRole, setPermissionRole] = useState<Item | null>(null);
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState("active");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminReason, setAdminReason] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [about, setAbout] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [operatorNotice, setOperatorNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await api<unknown>(`/${section}${section === "audit-logs" ? `?page=${page}&size=25` : ""}`);
      setValue(data);
      if (section === "profile" && data && typeof data === "object") {
        const obj = data as Item;
        setFullName(text(obj.fullName) === "—" ? "" : text(obj.fullName));
        setRoleTitle(text(obj.roleTitle) === "—" ? "" : text(obj.roleTitle));
        setAbout(text(obj.about) === "—" ? "" : text(obj.about));
      }
      if (section === "platform" && data && typeof data === "object") {
        const obj = data as Item;
        setSupportEmail(String(obj.support_email || ""));
        setOperatorNotice(String(obj.operator_notice || ""));
      }
    } catch (e) { setError(errorText(e)); }
    finally { setLoading(false); }
  }, [section, page]);
  useEffect(() => { void load(); }, [load]);
  const rows = useMemo(() => Array.isArray(value) ? value as Item[] : [], [value]);
  const record: Item = value && typeof value === "object" && !Array.isArray(value) ? value as Item : {};
  const representativeOrg = rows.find(
    (item) => String(item.id) === representativeOrgId,
  );
  const filtered = useMemo(() => rows.filter((item) => Object.values(item).some((v) => String(v ?? "").toLowerCase().includes(query.toLowerCase()))), [rows, query]);
  async function mutate(path: string, method: string, input: unknown, success: string) {
    setWorking(true); setError(""); setNotice("");
    try { await api(path, method, input); setNotice(success); await load(); }
    catch (e) { setError(errorText(e)); }
    finally { setWorking(false); }
  }
  async function submitOrganization(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await mutate("/organizations", "POST", { name: orgName, code: orgCode }, "Organization created and audited.");
    setOrgName(""); setOrgCode("");
  }
  function editOrganization(item: Item) {
    setEditOrg(item);
    setEditName(String(item.name || ""));
    setEditStatus(String(item.status || "active"));
    setError("");
  }
  async function saveOrganizationEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editOrg) return;
    setWorking(true); setError(""); setNotice("");
    try {
      await api(`/organizations/${encodeURIComponent(String(editOrg.id))}`, "PATCH", { name: editName, status: editStatus });
      setEditOrg(null);
      setNotice("Organization updated and audited.");
      await load();
    } catch (err) { setError(errorText(err)); }
    finally { setWorking(false); }
  }
  function changeAdmin(grant: boolean) {
    if (!adminEmail.trim() || adminReason.trim().length < 12) { setError("Existing verified user email and a reason of at least 12 characters are required."); return; }
    if (!window.confirm(`${grant ? "Grant" : "Revoke"} ADMIN role for ${adminEmail}? This change is audited.`)) return;
    void mutate(`/admins/${grant ? "grant" : "revoke"}`, "POST", { email: adminEmail, reason: adminReason }, "Admin role changed and audited.");
  }
  const tile: { label: string; key: string; icon: ReactNode; url: string }[] = [
    { label: "Active users", key: "users", icon: <Users />, url: "/super-admin/members" },
    { label: "Organizations", key: "organizations", icon: <Building2 />, url: "/super-admin/organizations" },
    { label: "Active admins", key: "admins", icon: <ShieldCheck />, url: "/super-admin/admins" },
    { label: "Active subscriptions", key: "activeSubscriptions", icon: <CreditCard />, url: "/super-admin/subscriptions" },
    { label: "Audit events", key: "auditEvents", icon: <FileClock />, url: "/super-admin/audit-logs" },
  ];
  return <main className="mx-auto w-full max-w-[1250px] px-5 py-8 md:px-9 md:py-10">
    <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div><p className="mb-1.5 text-xs font-bold uppercase tracking-[.2em] text-indigo-600">Deligh Campus · Platform control</p>
        <h1 className="text-3xl font-bold tracking-tight text-[#0a1050] md:text-4xl">{SECTIONS[section].label}</h1>
        <p className="mt-2 max-w-[690px] text-sm leading-6 text-slate-600">{SECTIONS[section].description}</p>
      </div>
      <Action secondary onClick={() => void load()} disabled={loading || working || representativeOrgId !== null || permissionRole !== null}><RefreshCcw className="mr-2 h-4 w-4" /> Refresh</Action>
    </header>
    {error && <div role="alert" className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><XCircle className="h-4 w-4 shrink-0" />{error}</div>}
    {notice && <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 className="h-4 w-4 shrink-0" />{notice}</div>}
    {loading ? <Panel><div role="status" className="animate-pulse space-y-3"><div className="h-4 w-52 rounded bg-slate-100"/><div className="h-4 w-full rounded bg-slate-100"/><div className="h-4 w-2/3 rounded bg-slate-100"/></div><p className="mt-3 text-sm text-slate-500">Loading authorized API data…</p></Panel>
      : <>
        {section === "overview" && <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
            ["Manage members","/super-admin/members","Account status and access"],
            ["Role permissions","/super-admin/roles","Review access policies"],
            ["Organizations","/super-admin/organizations","Institution and organization controls"],
            ["System diagnostics","/super-admin/system","Database and migration health"],
          ].map(([label,href,detail])=><a key={href} href={href} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-300 focus-visible:ring-2 focus-visible:ring-indigo-600"><div className="flex items-center justify-between gap-2 font-semibold text-[#0a1050]">{label}<ArrowRight className="h-4 w-4"/></div><p className="mt-1 text-xs text-slate-600">{detail}</p></a>)}</div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{tile.map((t) => <a href={t.url} key={t.key} className="group rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md">
            <span className="mb-5 inline-flex rounded-xl bg-indigo-100 p-3 text-indigo-700">{t.icon}</span>
            <div className="flex items-end justify-between"><div><div className="text-3xl font-bold tabular-nums text-[#0a1050]">{text(record[t.key])}</div><div className="mt-1 text-sm text-slate-600">{t.label}</div></div><ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600"/></div>
          </a>)}</div>
        </>}
        {section === "organizations" && <div className="space-y-5">
          <Panel><h2 className="mb-4 text-lg font-semibold text-slate-900">Create organization</h2><form onSubmit={(e) => void submitOrganization(e)} className="grid gap-4 md:grid-cols-[1fr_220px_auto] md:items-end">
            <Field label="Organization name" value={orgName} setValue={setOrgName} maxLength={160} />
            <Field label="Unique code" value={orgCode} setValue={setOrgCode} maxLength={32} hint="A–Z, digits, _ or -" />
            <Action type="submit" disabled={working || orgName.trim().length < 2 || orgCode.trim().length < 2}>Create</Action>
          </form></Panel>
          <Panel><ListHeader total={filtered.length} query={query} setQuery={setQuery}/>
            <Table rows={filtered} columns={[{key:"name",title:"Organization"},{key:"code",title:"Code"},{key:"status",title:"Status",render:r=><StateTag value={r.status}/>},{key:"userCount",title:"Users"},{key:"createdAt",title:"Created",render:r=>date(r.createdAt)}, {key:"edit",title:"Actions",render:r=><div className="flex flex-wrap gap-2"><Action secondary onClick={()=>editOrganization(r)} disabled={working || representativeOrgId !== null}>Edit</Action><Action secondary onClick={()=>setRepresentativeOrgId(String(r.id))} disabled={working || representativeOrgId !== null}>Representatives</Action></div>}]} />
          </Panel>
          {representativeOrg && (
            <InstitutionRepresentatives
              key={String(representativeOrg.id)}
              organizationId={String(representativeOrg.id)}
              organizationName={String(representativeOrg.name)}
              organizationStatus={String(representativeOrg.status)}
              onClose={()=>setRepresentativeOrgId(null)}
              onChanged={async () => {
                const data = await api<unknown>("/organizations");
                setValue(data);
              }}
            />
          )}
          {editOrg && <div role="presentation" className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
            <section role="dialog" aria-modal="true" aria-label="Edit organization" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mb-5 flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">Organization management</p><h3 className="mt-1 text-xl font-bold text-slate-950">Edit organization</h3></div><button aria-label="Close edit dialog" disabled={working} onClick={()=>setEditOrg(null)} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><XCircle className="h-5 w-5"/></button></div>
              <form onSubmit={(event)=>void saveOrganizationEdit(event)} className="space-y-4">
                <Field label="Organization name" value={editName} setValue={setEditName} maxLength={160}/>
                <label className="block text-sm font-medium text-slate-700">Status<select value={editStatus} onChange={e=>setEditStatus(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900">
                  <option value="active">Active</option><option value="suspended">Suspended</option>
                </select></label>
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                <p className="text-xs leading-5 text-slate-500">Changes are permanent, role-checked and logged in the audit trail. Suspending an organization may affect linked institution access.</p>
                <div className="flex justify-end gap-2"><Action secondary onClick={()=>setEditOrg(null)} disabled={working}>Cancel</Action><Action type="submit" disabled={working || editName.trim().length < 2}>Save changes</Action></div>
              </form>
            </section>
          </div>}
        </div>}
        {section === "roles" && <div className="space-y-5">
          {!permissionRole && <Panel>
            <ListHeader total={filtered.length} query={query} setQuery={setQuery}/>
            <Table rows={filtered} columns={[
              {key:"name",title:"Role"},
              {key:"code",title:"Code"},
              {key:"systemRole",title:"System role",render:r=><StateTag value={r.systemRole === true ? "System" : "Custom"}/>},
              {key:"permissions",title:"Assigned permissions",render:r=>
                <details className="max-w-md"><summary className="cursor-pointer font-medium text-indigo-800">{Array.isArray(r.permissions) ? r.permissions.length : 0} assigned permissions</summary><div className="mt-2 flex flex-wrap gap-1.5">{Array.isArray(r.permissions) ? r.permissions.map((permission:string)=><span key={permission} className="rounded-md bg-indigo-50 px-2 py-1 text-xs text-indigo-800">{permission}</span>) : null}</div></details>
              },
              {key:"action",title:"Action",render:r=>
                r.systemRole === true &&
                Object.prototype.hasOwnProperty.call(
                  EDITABLE_ROLE_PERMISSIONS,
                  String(r.code),
                )
                ? <Action secondary
                    disabled={working || permissionRole !== null}
                    onClick={()=>setPermissionRole(r)}>
                    Edit permissions
                  </Action>
                : <span className="text-xs font-medium text-slate-500">Protected</span>
              }
            ]}/>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Super Admin permissions are protected. Operational role
              changes require an audit reason and backend authorization.
            </p>
          </Panel>}

          {permissionRole && (
            <RolePermissionEditor
              key={String(permissionRole.id)}
              roleId={String(permissionRole.id)}
              roleCode={String(permissionRole.code)}
              onClose={()=>setPermissionRole(null)}
              onChanged={async()=>{
                const data = await api<unknown>("/roles");
                setValue(data);
              }}
            />
          )}
        </div>}
{section === "admins" && <div className="space-y-5"><AdminInvitations/><Panel><h2 className="mb-1 text-lg font-semibold">Manage existing verified users</h2><p className="mb-4 text-sm text-slate-600">This grants/revokes ADMIN only, never SUPER_ADMIN. No unverified account creation and no hardcoded credentials.</p>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Existing verified account email" type="email" value={adminEmail} setValue={setAdminEmail}/><Field label="Audit reason (min 12 characters)" value={adminReason} setValue={setAdminReason} maxLength={300}/></div>
          <div className="mt-4 flex flex-wrap gap-2"><Action disabled={working} onClick={()=>changeAdmin(true)}>Grant Admin</Action><Action secondary disabled={working} onClick={()=>changeAdmin(false)}>Revoke Admin</Action></div>
        </Panel><Panel><ListHeader total={filtered.length} query={query} setQuery={setQuery}/><Table rows={filtered} columns={[{key:"fullName",title:"Name"},{key:"email",title:"Email"},{key:"roles",title:"Current roles"},{key:"active",title:"Active",render:r=><StateTag value={r.active}/>},{key:"emailVerified",title:"Email verified",render:r=><StateTag value={r.emailVerified}/>}]} /></Panel></div>}
        {section === "subscriptions" && <Panel><ListHeader total={filtered.length} query={query} setQuery={setQuery}/><Table rows={filtered} columns={[{key:"organizationName",title:"Organization"},{key:"plan",title:"Plan"},{key:"status",title:"Status",render:r=><StateTag value={r.status}/>},{key:"startedAt",title:"Started",render:r=>date(r.startedAt)},{key:"endsAt",title:"Ends",render:r=>date(r.endsAt)}]} /><p className="mt-4 text-xs text-slate-500">Financial mutations disabled until billing, approval, invoices and audit policy are implemented.</p></Panel>}
        {section === "analytics" && <div className="grid gap-4 lg:grid-cols-2"><Bars title="Active users by role (may overlap)" data={Array.isArray(record.usersByRole)?record.usersByRole as Item[]:[]}/><Bars title="Organizations by status" data={Array.isArray(record.organizationsByStatus)?record.organizationsByStatus as Item[]:[]}/><Bars title="Subscriptions by status" data={Array.isArray(record.subscriptionsByStatus)?record.subscriptionsByStatus as Item[]:[]}/></div>}
        {section === "system" && <div className="grid gap-4 md:grid-cols-2"><Panel><div className="mb-3 flex items-center gap-2 text-lg font-semibold"><Database className="h-5 w-5 text-indigo-700"/> Database</div><StateTag value={record.database}/><p className="mt-3 text-sm text-slate-500">Authenticated read against application PostgreSQL</p></Panel>
          <Panel><div className="mb-3 flex items-center gap-2 text-lg font-semibold"><Activity className="h-5 w-5 text-indigo-700"/> Flyway</div><p className="text-sm">Latest version: <strong>{text((record.latestMigration as Item | undefined)?.version)}</strong></p><p className="mt-2 text-sm">{text((record.latestMigration as Item | undefined)?.description)}</p><p className="mt-3 text-xs text-slate-500">Platform metadata entries: {text(record.settingsCount)}</p></Panel>
          <p className="text-sm text-slate-500 md:col-span-2">Database and migration status are shown here. Email, Google sign-in and infrastructure monitoring are managed separately.</p>
        </div>}
        {section === "audit-logs" && <Panel><Table rows={Array.isArray(record.items) ? record.items as Item[]:[]} columns={[{key:"createdAt",title:"When",render:r=>date(r.createdAt)},{key:"actor",title:"Actor"},{key:"action",title:"Action"},{key:"resourceType",title:"Resource"},{key:"resourceId",title:"Resource ID"}]} />
          <div className="mt-4 flex items-center justify-between gap-3"><span className="text-sm text-slate-500">Total events: {text(record.totalItems)}</span><div className="flex items-center gap-2"><Action secondary onClick={()=>setPage(p=>Math.max(0,p-1))} disabled={page===0}><ChevronLeft className="h-4 w-4"/> Previous</Action><span className="px-2 text-sm">Page {page+1}</span><Action secondary onClick={()=>setPage(p=>p+1)} disabled={page+1>=Number(record.totalPages??1)}>Next <ChevronRight className="h-4 w-4"/></Action></div></div>
        </Panel>}
        {section === "platform" && <Panel><h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Settings2 className="h-5 w-5"/> Operator metadata</h2><p className="mb-6 text-sm text-slate-500">Saved in PostgreSQL with an audit event. These fields do not modify authentication, payment settings or registration policy.</p>
          <form onSubmit={(e)=>{e.preventDefault();void mutate("/platform","PUT",{supportEmail,operatorNotice},"Operator metadata saved and audited.");}} className="space-y-4">
            <Field label="Support email" value={supportEmail} setValue={setSupportEmail} type="email" maxLength={254}/>
            <label className="block text-sm font-medium text-slate-700">Internal operator note<textarea value={operatorNotice} maxLength={600} rows={4} onChange={e=>setOperatorNotice(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-indigo-600"/></label>
            <Action type="submit" disabled={working}>Save metadata</Action>
          </form>
        </Panel>}
        {section === "profile" && <Panel className="max-w-3xl"><div className="mb-5 flex items-center gap-3"><span className="rounded-2xl bg-indigo-100 p-3 text-indigo-700"><UserRound/></span><div><h2 className="text-lg font-semibold text-slate-900">Administrator profile</h2><p className="text-sm text-slate-500">Your account is managed by secure identity services.</p></div></div>
          <form onSubmit={e=>{e.preventDefault();void mutate("/profile","PATCH",{fullName,roleTitle,about},"Profile saved and audited.");}} className="space-y-4">
            <Field label="Full name" value={fullName} setValue={setFullName} maxLength={120}/>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><p className="text-xs font-semibold text-slate-500">Verified email — read-only</p><p className="mt-1 break-all text-sm text-slate-800">{text(record.email)}</p></div>
            <Field label="Role title" value={roleTitle} setValue={setRoleTitle} maxLength={100}/>
            <label className="block text-sm font-medium text-slate-700">About<textarea value={about} maxLength={1000} rows={4} onChange={e=>setAbout(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-indigo-600"/></label>
            <Action type="submit" disabled={working || fullName.trim().length < 2}>Save profile</Action>
          </form></Panel>}
        {section === "notifications" && <Panel><div className="mb-5 flex items-center gap-2 text-lg font-semibold"><Bell className="h-5 w-5 text-indigo-700"/> My notifications</div>
          {rows.length ? <div className="space-y-3">{rows.map(r=><div key={text(r.id)} className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${r.read ? "border-slate-100 bg-white":"border-indigo-100 bg-indigo-50"}`}>
            <div className="max-w-2xl"><div className="font-semibold text-slate-900">{text(r.title)}</div><p className="mt-1 text-sm text-slate-600">{text(r.body)}</p><p className="mt-1 text-xs text-slate-400">{date(r.createdAt)}</p></div>
            {!r.read && <Action secondary disabled={working} onClick={()=>void mutate(`/notifications/${encodeURIComponent(String(r.id))}/read`,"POST",{},"Marked as read.")}>Mark read</Action>}
          </div>)}</div> : <p className="text-sm text-slate-500">No notifications yet.</p>}
        </Panel>}
      </>}
    <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500"><span>Authorized data only · Spring Boot enforces all access</span><a href="/super-admin/profile" className="font-semibold text-indigo-700 hover:underline">My profile <ArrowRight className="inline h-3 w-3"/></a></footer>
  </main>;
}
function ListHeader({ total, query, setQuery }: { total: number; query: string; setQuery: (value: string) => void }) {
  return <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-semibold text-slate-900">Records <span className="ml-1 text-sm font-normal text-slate-500">({total})</span></h2>
    <label className="relative block min-w-[220px]"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><span className="sr-only">Filter records</span><input aria-label="Filter records" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search shown records" className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-600"/></label>
  </div>;
}
