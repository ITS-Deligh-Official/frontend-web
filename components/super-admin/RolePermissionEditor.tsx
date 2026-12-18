"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import {
  ShieldCheck,
  ShieldAlert,
  RefreshCcw,
  Save,
} from "lucide-react";

import {
  EDITABLE_ROLE_PERMISSIONS,
} from "@/lib/config/editable-role-permissions";

type Permission = {
  id: string;
  code: string;
  name: string;
  description: string;
};

type RoleRecord = {
  id: string;
  code: string;
  name: string;
  systemRole: boolean;
  permissions: string[];
};

type MutationResult = {
  roleId: number | string;
  roleCode: string;
  permissions: string[];
  updated: boolean;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

const ROOT = "/api/backend/v1/super-admin";

const primaryButton =
  "inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 disabled:opacity-50";

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to complete this request.";
}

function safeId(value: unknown): string | null {
  if (
    typeof value === "number" &&
    !Number.isSafeInteger(value)
  ) {
    return null;
  }

  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return null;
  }

  const id = String(value);

  return /^[1-9]\d*$/.test(id) ? id : null;
}

function sameCodes(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    [...left].sort().every(
      (code, index) => code === [...right].sort()[index],
    )
  );
}

async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${ROOT}${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    signal,
    headers: {
      Accept: "application/json",
      ...(body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
    },
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body) }),
  });

  const result = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<T> | null;

  if (response.status === 401) {
    throw new Error("Your session expired. Please log in again.");
  }

  if (response.status === 403) {
    throw new Error(
      result?.message || "This permission change is not authorized.",
    );
  }

  if (!response.ok || result?.success !== true || result.data == null) {
    throw new Error(
      result?.message || `Request failed (${response.status}).`,
    );
  }

  return result.data;
}

function parseCatalog(data: unknown): Permission[] {
  if (!Array.isArray(data)) {
    throw new Error("Invalid permission catalog.");
  }

  const ids = new Set<string>();
  const codes = new Set<string>();

  return data.map((row) => {
    if (!row || typeof row !== "object") {
      throw new Error("Invalid permission record.");
    }

    const id = safeId(row.id);

    if (
      !id ||
      typeof row.code !== "string" ||
      !row.code ||
      ids.has(id) ||
      codes.has(row.code)
    ) {
      throw new Error("Invalid or duplicate permission identity.");
    }

    ids.add(id);
    codes.add(row.code);

    return {
      id,
      code: row.code,
      name: typeof row.name === "string"
        ? row.name
        : row.code,
      description: typeof row.description === "string"
        ? row.description
        : "",
    };
  });
}

function parseRole(
  data: unknown,
  roleId: string,
  roleCode: string,
): RoleRecord {
  if (!Array.isArray(data)) {
    throw new Error("Invalid role response.");
  }

  const rows = data.filter(
    (row) =>
      row &&
      safeId(row.id) === roleId &&
      row.code === roleCode,
  );

  if (rows.length !== 1) {
    throw new Error("Selected role is no longer available.");
  }

  const row = rows[0];

  if (
    row.systemRole !== true ||
    !Array.isArray(row.permissions) ||
    !row.permissions.every(
      (code: unknown) => typeof code === "string",
    ) ||
    new Set(row.permissions).size !== row.permissions.length
  ) {
    throw new Error("Invalid role permission state.");
  }

  return {
    id: roleId,
    code: roleCode,
    name: String(row.name ?? roleCode),
    systemRole: true,
    permissions: row.permissions,
  };
}

export default function RolePermissionEditor({
  roleId,
  roleCode,
  onClose,
  onChanged,
}: {
  roleId: string;
  roleCode: string;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [catalog, setCatalog] = useState<Permission[]>([]);
  const [baseline, setBaseline] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"all" | "granted" | "available">("all");

  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [working, setWorking] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);

  const mutationLock = useRef(false);

  const scope = EDITABLE_ROLE_PERMISSIONS[roleCode];

  const permittedRole =
    safeId(roleId) !== null &&
    roleCode !== "SUPER_ADMIN" &&
    Object.prototype.hasOwnProperty.call(
      EDITABLE_ROLE_PERMISSIONS,
      roleCode,
    );

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setLoaded(false);
    setError("");

    async function load() {
      try {
        if (!permittedRole || !scope) {
          throw new Error("This role is protected from editing.");
        }

        const [permissionData, roleData] = await Promise.all([
          request<unknown>(
            "/permissions",
            "GET",
            undefined,
            controller.signal,
          ),
          request<unknown>(
            "/control-v2/roles",
            "GET",
            undefined,
            controller.signal,
          ),
        ]);

        const permissions = parseCatalog(permissionData);

        const role = parseRole(
          roleData,
          roleId,
          roleCode,
        );

        const available = permissions.filter(
          (permission) => scope.includes(permission.code),
        );

        if (
          !scope.every(
            (code) => available.some((p) => p.code === code),
          )
        ) {
          throw new Error(
            "The required permission catalog is incomplete. Verify backend migrations before editing.",
          );
        }

        if (
          !role.permissions.every(
            (code) => scope.includes(code),
          )
        ) {
          throw new Error(
            "Existing assignments exceed the supported role scope. Administrative review is required.",
          );
        }

        if (!controller.signal.aborted) {
          setCatalog(available);
          setBaseline(role.permissions);
          setSelected(role.permissions);
          setLoaded(true);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(errorText(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [roleId, roleCode, permittedRole, scope, reload]);

  const added = selected.filter(
    (code) => !baseline.includes(code),
  );

  const removed = baseline.filter(
    (code) => !selected.includes(code),
  );

  const dirty = added.length > 0 || removed.length > 0;

  const reasonLength = reason.trim().length;

  const matching = catalog.filter(
    (permission) =>
      `${permission.code} ${permission.name} ${permission.description}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  const visible = matching.filter(p => view === "all" || (view === "granted" ? selected.includes(p.code) : !selected.includes(p.code)));
  const groups = Array.from(new Set(visible.map(p => p.code.split(":").slice(0, /^(student|trainer|institution|recruiter|governance):/.test(p.code) ? 2 : 1).join(":")))).sort();
  function setGroup(codes: string[], grant: boolean) {
    if (working || !loaded || !codes.every(code => scope?.includes(code))) return;
    setSelected(current => grant ? Array.from(new Set([...current, ...codes])) : current.filter(code => !codes.includes(code)));
    setNotice("");
  }

  function toggle(code: string) {
    if (
      working ||
      !loaded ||
      !scope?.includes(code)
    ) {
      return;
    }

    setSelected((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code],
    );

    setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      mutationLock.current ||
      !permittedRole ||
      !loaded ||
      loading ||
      !dirty
    ) {
      return;
    }

    if (reasonLength < 12 || reasonLength > 500) {
      setError("Audit reason must contain 12-500 characters.");
      return;
    }

    if (
      selected.length > 256 ||
      !selected.every((code) => scope?.includes(code))
    ) {
      setError("Invalid permission selection.");
      return;
    }

    const ids = selected.map(
      (code) => catalog.find((p) => p.code === code)?.id,
    );

    if (ids.some((id) => !id)) {
      setError("Permission catalog changed. Refresh first.");
      return;
    }

    const warning = selected.length === 0
      ? "\nWARNING: This removes all permissions from the role."
      : "";

    if (
      !window.confirm(
        `Update ${roleCode} permissions?\nAdded: ${added.length}\nRemoved: ${removed.length}${warning}\nThis affects all users assigned this role.`,
      )
    ) {
      return;
    }

    mutationLock.current = true;
    setWorking(true);
    setError("");
    setNotice("");

    try {
      // Detect changes made since the editor loaded.
      // Atomic conflict detection still requires a backend revision contract.
      const freshData = await request<unknown>(
        "/control-v2/roles",
      );

      const freshRole = parseRole(
        freshData,
        roleId,
        roleCode,
      );

      if (!sameCodes(freshRole.permissions, baseline)) {
        setLoaded(false);
        throw new Error(
          "Role permissions changed after this editor opened. Refresh and review before saving.",
        );
      }

      const result = await request<MutationResult>(
        `/control-v2/roles/${encodeURIComponent(roleId)}/permissions`,
        "PUT",
        {
          permissionIds: ids,
          expectedPermissionCodes: baseline,
          reason: reason.trim(),
        },
      );

      if (
        safeId(result.roleId) !== roleId ||
        result.roleCode !== roleCode ||
        typeof result.updated !== "boolean" ||
        !Array.isArray(result.permissions) ||
        !result.permissions.every(
          (code) => typeof code === "string",
        ) ||
        !sameCodes(result.permissions, selected)
      ) {
        setLoaded(false);
        throw new Error(
          "Unexpected update response. Refresh to verify the saved role before retrying.",
        );
      }

      setBaseline(result.permissions);
      setSelected(result.permissions);
      setReason("");

      setNotice(
        result.updated
          ? "Role permissions updated and audited."
          : "No permission changes were required.",
      );

      try {
        await onChanged();
      } catch {
        setError(
          "Permissions were saved, but the parent role list could not refresh.",
        );
      }
    } catch (err) {
      setLoaded(false);
      setError(errorText(err));
    } finally {
      mutationLock.current = false;
      setWorking(false);
    }
  }

  function refresh() {
    if (
      dirty &&
      !window.confirm("Discard unsaved permission selections?")
    ) {
      return;
    }

    setNotice("");
    setReload((value) => value + 1);
  }

  function close() {
    if (
      dirty &&
      !window.confirm("Discard unsaved permission selections?")
    ) {
      return;
    }

    onClose();
  }

  return (
    <section className="mt-5 rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-700">
            <ShieldCheck className="h-4 w-4" />
            Role policy management
          </p>

          <h2 className="text-xl font-semibold text-slate-900">
            {roleCode}
          </h2>

          <p className="mt-1 text-sm text-slate-600">
            Changes affect every account assigned this role.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className={secondaryButton}
            disabled={loading || working}
            onClick={refresh}
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </button>

          <button
            type="button"
            className={secondaryButton}
            disabled={working}
            onClick={close}
          >
            Close
          </button>
        </div>
      </header>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="py-6 text-sm text-slate-500">
          Loading the authorized permission catalog...
        </p>
      ) : !loaded ? (
        <p className="py-6 text-sm text-slate-500">
          Permission editing is unavailable. Refresh to verify current policy.
        </p>
      ) : (
        <form onSubmit={(event) => void save(event)} className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Supported", catalog.length],
              ["Selected", selected.length],
              ["Added", added.length],
              ["Removed", removed.length],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <label className="block text-sm font-medium text-slate-700">
            Search permissions
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2"
              placeholder="Search permission codes or names"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Permission filter">
            {([['all','All supported'],['granted','Granted'],['available','Not granted']] as const).map(([key,label]) => <button key={key} type="button" aria-pressed={view===key} onClick={()=>setView(key)} className={`${secondaryButton} ${view===key ? "ring-2 ring-indigo-500" : ""}`}>{label} ({key==='all'?catalog.length:key==='granted'?selected.length:catalog.length-selected.length})</button>)}
            <span className="ml-auto text-xs text-slate-500">Only supported role permissions can be changed.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondaryButton} disabled={working || visible.length===0} onClick={()=>setGroup(visible.map(p=>p.code),true)}>Grant shown</button>
            <button type="button" className={secondaryButton} disabled={working || visible.length===0} onClick={()=>setGroup(visible.map(p=>p.code),false)}>Remove shown</button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[510px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr><th scope="col" className="px-4 py-3">Module / permission</th><th scope="col" className="px-4 py-3">Access</th><th scope="col" className="px-4 py-3">Grant</th></tr></thead>
              <tbody>{groups.map(group=>{
                const rows=visible.filter(p=>p.code.split(":").slice(0,/^(student|trainer|institution|recruiter|governance):/.test(p.code)?2:1).join(":")===group);
                return <PermissionGroup key={group} group={group} rows={rows} selected={selected} baseline={baseline} working={working} toggle={toggle} setGroup={setGroup}/>;
              })}{visible.length===0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-slate-500">No matching permissions.</td></tr>}</tbody>
            </table>
          </div>

          {dirty && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
              <h3 className="font-semibold">Review changes</h3>

              <p className="break-words text-emerald-800">
                Add: {added.join(", ") || "None"}
              </p>

              <p className="break-words text-rose-800">
                Remove: {removed.join(", ") || "None"}
              </p>
            </div>
          )}

          {selected.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <ShieldAlert className="mr-2 inline h-4 w-4" />
              Saving an empty selection removes all permissions
              from this role.
            </p>
          )}

          <label className="block text-sm font-medium text-slate-700">
            Mandatory audit reason (12-500 characters)

            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              minLength={12}
              maxLength={500}
              required
              disabled={working}
              rows={3}
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-sm"
            />

            <span className="mt-1 block text-xs text-slate-500">
              {reasonLength}/500 characters
            </span>
          </label>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className={secondaryButton}
              disabled={working || !dirty}
              onClick={() => {
                setSelected([...baseline]);
                setReason("");
              }}
            >
              Reset selection
            </button>

            <button
              type="submit"
              className={primaryButton}
              disabled={
                working ||
                !dirty ||
                reasonLength < 12 ||
                reasonLength > 500
              }
            >
              <Save className="h-4 w-4" />
              {working ? "Saving..." : "Save permissions"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
function PermissionGroup({group,rows,selected,baseline,working,toggle,setGroup}:{group:string;rows:Permission[];selected:string[];baseline:string[];working:boolean;toggle:(code:string)=>void;setGroup:(codes:string[],grant:boolean)=>void}) {
 return <><tr className="border-t border-slate-200 bg-slate-50"><th scope="row" colSpan={2} className="px-4 py-2 font-semibold capitalize text-slate-800">{group.split(":").join(" / ")} <span className="font-normal text-slate-500">({rows.filter(p=>selected.includes(p.code)).length}/{rows.length})</span></th><td className="px-4 py-2"><div className="flex gap-2"><button type="button" disabled={working} className="text-xs font-semibold text-indigo-700 disabled:opacity-50" onClick={()=>setGroup(rows.map(p=>p.code),true)}>All</button><button type="button" disabled={working} className="text-xs font-semibold text-slate-700 disabled:opacity-50" onClick={()=>setGroup(rows.map(p=>p.code),false)}>None</button></div></td></tr>
 {rows.map(p=>{const checked=selected.includes(p.code);const changed=checked!==baseline.includes(p.code);return <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="px-4 py-3"><div className="font-medium text-slate-900">{p.name}</div><div className="break-all text-xs text-slate-500">{p.code}</div>{p.description&&<div className="text-xs text-slate-500">{p.description}</div>}</td><td className="px-4 py-3 whitespace-nowrap"><span className={checked?"text-emerald-800":"text-slate-600"}>{checked?"Granted":"Not granted"}</span>{changed&&<div className="text-xs text-indigo-700">Unsaved change</div>}</td><td className="px-4 py-3"><input type="checkbox" aria-label={`Grant ${p.code}`} checked={checked} disabled={working} onChange={()=>toggle(p.code)} className="h-4 w-4 accent-indigo-700"/></td></tr>})}</>;
}
