"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Bell,
  RefreshCcw,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  workspaceAccountService,
  type AccountProfile,
  type ProfileChanges,
  type WorkspaceNotification,
  type WorkspaceRole,
} from "@/services/workspace-account.service";

function useAccountResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const active = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    active.current?.abort();

    const controller = new AbortController();
    active.current = controller;

    setData(null);
    setLoading(true);
    setError("");

    try {
      const result = await loader(controller.signal);

      if (!controller.signal.aborted) {
        setData(result);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "Account information is unavailable.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [loader]);

  useEffect(() => {
    void refresh();

    function handleVisibility() {
      if (document.visibilityState === "hidden") {
        active.current?.abort();
        setData(null);
        setLoading(true);
      } else {
        void refresh();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility,
    );

    return () => {
      active.current?.abort();

      document.removeEventListener(
        "visibilitychange",
        handleVisibility,
      );
    };
  }, [refresh]);

  return { data, loading, error, refresh };
}

function WorkspaceHeader({
  title,
  description,
  loading,
  refresh,
}: {
  title: string;
  description: string;
  loading: boolean;
  refresh: () => void;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-bold text-primary">
          {title}
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-grey-60">
          {description}
        </p>
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={refresh}
        className="inline-flex items-center gap-2 rounded-lg border border-grey-30 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
      >
        <RefreshCcw className="h-4 w-4" />
        Refresh
      </button>
    </header>
  );
}

function ResourceError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      {message}
    </p>
  );
}

function Field({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-lg border border-grey-20 p-4">
      <dt className="text-xs font-medium text-grey-60">
        {label}
      </dt>

      <dd className="mt-2 whitespace-pre-wrap break-words text-sm font-semibold text-primary">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function ProfileEditor({
  profile,
  onSaved,
}: {
  profile: AccountProfile;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

  const busy = useRef(false);

  const [name, setName] = useState(profile.fullName);
  const [mobile, setMobile] = useState(profile.mobile ?? "");
  const [title, setTitle] = useState(profile.roleTitle ?? "");
  const [about, setAbout] = useState(profile.about ?? "");

  function begin() {
    setName(profile.fullName);
    setMobile(profile.mobile ?? "");
    setTitle(profile.roleTitle ?? "");
    setAbout(profile.about ?? "");
    setError("");
    setUncertain(false);
    setEditing(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();

    if (busy.current || uncertain) return;

    setError("");

    const fullName = name.trim();
    const phone = mobile.trim();
    const roleTitle = title.trim();
    const biography = about.trim();

    if (
      fullName.length < 2 ||
      fullName.length > 120 ||
      roleTitle.length > 100 ||
      biography.length > 1000 ||
      (phone !== "" && !/^\+?[0-9]{7,15}$/.test(phone))
    ) {
      setError("Please check the profile field limits.");
      return;
    }

    const changes: ProfileChanges = {};

    if (fullName !== profile.fullName) {
      changes.fullName = fullName;
    }

    if (phone !== (profile.mobile ?? "")) {
      changes.mobile = phone;
    }

    if (roleTitle !== (profile.roleTitle ?? "")) {
      changes.roleTitle = roleTitle;
    }

    if (biography !== (profile.about ?? "")) {
      changes.about = biography;
    }

    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }

    busy.current = true;
    setSaving(true);

    try {
      const result =
        await workspaceAccountService.updateProfile(changes);

      if (result.id !== profile.id) {
        throw new Error("Account identity verification failed.");
      }

      setEditing(false);
      onSaved();
    } catch (err) {
      setUncertain(true);
      setError(
        (err instanceof Error
          ? err.message
          : "Profile update could not be confirmed.") +
        " Refresh the profile before trying again.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={begin}
        className="mt-5 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white"
      >
        Edit Profile
      </button>
    );
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-grey-30 px-3 py-2 text-sm";

  return (
    <form
      onSubmit={save}
      className="mt-5 space-y-4 border-t border-grey-20 pt-5"
    >
      <fieldset disabled={saving || uncertain} className="space-y-4">
        <div>
          <label htmlFor="account-full-name" className="text-sm font-medium">
            Full name
          </label>
          <input
            id="account-full-name"
            className={inputClass}
            value={name}
            minLength={2}
            maxLength={120}
            required
            onChange={event => setName(event.target.value)}
          />
        </div>

        <div>
          <label htmlFor="account-mobile" className="text-sm font-medium">
            Mobile
          </label>
          <input
            id="account-mobile"
            type="tel"
            className={inputClass}
            value={mobile}
            maxLength={16}
            onChange={event => setMobile(event.target.value)}
          />
        </div>

        <div>
          <label htmlFor="account-title" className="text-sm font-medium">
            Professional title
          </label>
          <input
            id="account-title"
            className={inputClass}
            value={title}
            maxLength={100}
            onChange={event => setTitle(event.target.value)}
          />
        </div>

        <div>
          <label htmlFor="account-about" className="text-sm font-medium">
            About
          </label>
          <textarea
            id="account-about"
            className={inputClass}
            rows={5}
            value={about}
            maxLength={1000}
            onChange={event => setAbout(event.target.value)}
          />
          <p className="mt-1 text-xs text-grey-60">
            {about.length}/1000 characters
          </p>
        </div>
      </fieldset>

      {error && <ResourceError message={error} />}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving || uncertain}
          className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setEditing(false);
            if (uncertain) onSaved();
          }}
          className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold"
        >
          {uncertain ? "Reload profile" : "Cancel"}
        </button>
      </div>
    </form>
  );
}

export function WorkspaceProfile() {
  const loader = useCallback(
    (signal: AbortSignal) =>
      workspaceAccountService.profile(signal),
    [],
  );

  const resource = useAccountResource<AccountProfile>(loader);
  const profile = resource.data;

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <WorkspaceHeader
        title="My Profile"
        description="Your verified Deligh Campus account information."
        loading={resource.loading}
        refresh={() => void resource.refresh()}
      />

      {resource.error && (
        <ResourceError message={resource.error} />
      )}

      {resource.loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading your profile...
        </p>
      ) : !profile ? (
        <p className="text-sm text-grey-60">
          Profile unavailable. Refresh to retry.
        </p>
      ) : (
        <>
          <div className="rounded-xl border border-grey-20 bg-white p-6">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-full bg-grey-10">
                <UserRound className="h-8 w-8 text-primary" />
              </div>

              <div className="min-w-0">
                <h2 className="break-words text-xl font-semibold text-primary">
                  {profile.fullName}
                </h2>

                <p className="break-all text-sm text-grey-60">
                  {profile.email}
                </p>

                <p className="mt-2 flex items-center gap-2 text-xs text-grey-60">
                  <ShieldCheck className="h-4 w-4" />

                  {profile.emailVerified
                    ? "Email verified"
                    : "Email not verified"}
                </p>
              </div>
            </div>
          </div>

          {profile.roles.length > 0 && profile.roles.every(role => ["student", "trainer", "recruiter"].includes(role)) && (
            <div className="rounded-xl border border-grey-20 bg-white p-5 space-y-2">
              <h2 className="text-lg font-semibold text-primary">Account security</h2>
              <p className="text-sm text-grey-60">Manage Google sign-in linking. Availability depends on secure deployment and account eligibility.</p>
              <Link href="/account-security/google" className="inline-block rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold">Google account linking</Link>
              {profile.roles.includes("student") && <Link href="/student/recruitment-privacy" className="ml-3 inline-block text-sm underline">Recruitment privacy</Link>}
            </div>
          )}
          <div className="rounded-xl border border-grey-20 bg-white p-5">
            <h2 className="text-lg font-semibold text-primary">
              Account information
            </h2>

            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Full name" value={profile.fullName} />
              <Field label="Email address" value={profile.email} />
              <Field label="Mobile" value={profile.mobile} />
              <Field label="Professional title" value={profile.roleTitle} />
              <Field
                label="Profile status"
                value={profile.profileComplete ? "Complete" : "Incomplete"}
              />
              <Field
                label="Assigned roles"
                value={profile.roles.map(
                  role => role.replaceAll("_", " "),
                ).join(", ")}
              />
            </dl>

            <dl className="mt-3">
              <Field label="About" value={profile.about} />
            </dl>

            <p className="mt-4 text-xs leading-5 text-grey-60">
              Email address, assigned roles and institution membership cannot be changed through personal profile editing.
            </p>
            <ProfileEditor
              key={profile.id}
              profile={profile}
              onSaved={() => void resource.refresh()}
            />
          </div>
        </>
      )}
    </section>
  );
}

export function WorkspaceNotifications({
  role,
}: {
  role: WorkspaceRole;
}) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      workspaceAccountService.notifications(role, signal),
    [role],
  );

  const resource =
    useAccountResource<WorkspaceNotification[]>(loader);

  const items = resource.data;

  const mutationLock = useRef(false);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState("");

  async function mutateNotification(
    id: string,
    action: "read" | "delete",
  ) {
    if (role !== "student" || mutationLock.current) return;

    if (
      action === "delete" &&
      !window.confirm("Delete this notification?")
    ) {
      return;
    }

    mutationLock.current = true;
    setMutating(true);
    setMutationError("");

    try {
      if (action === "read") {
        await workspaceAccountService.markStudentNotificationRead(id);
      } else {
        await workspaceAccountService.deleteStudentNotification(id);
      }
    } catch (error) {
      setMutationError(
        error instanceof Error
          ? error.message
          : "Notification update could not be confirmed.",
      );
    } finally {
      await resource.refresh();
      mutationLock.current = false;
      setMutating(false);
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <WorkspaceHeader
        title="Notifications"
        description="Account-specific alerts returned by your authorized workspace."
        loading={resource.loading}
        refresh={() => void resource.refresh()}
      />

      {mutationError && (
        <ResourceError message={mutationError} />
      )}

      {resource.error && (
        <ResourceError message={resource.error} />
      )}

      {resource.loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading notifications...
        </p>
      ) : !items ? (
        <p className="text-sm text-grey-60">
          Notifications are unavailable. Refresh to retry.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-grey-20 bg-white p-5">
              <p className="text-sm text-grey-60">
                Notifications returned
              </p>

              <p className="mt-2 text-2xl font-bold text-primary">
                {items.length}
              </p>
            </div>

            <div className="rounded-xl border border-grey-20 bg-white p-5">
              <p className="text-sm text-grey-60">
                Unread in returned records
              </p>

              <p className="mt-2 text-2xl font-bold text-primary">
                {items.filter(item => !item.read).length}
              </p>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-grey-20 bg-white p-8 text-center">
              <Bell className="mx-auto h-8 w-8 text-grey-50" />

              <p className="mt-3 text-sm text-grey-60">
                No notifications were returned.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map(item => (
                <article
                  key={item.id}
                  className="rounded-xl border border-grey-20 bg-white p-5"
                >
                  <div className="flex flex-wrap justify-between gap-3">
                    <h2 className="break-words font-semibold text-primary">
                      {item.title}
                    </h2>

                    <span className="text-xs font-semibold text-grey-60">
                      {item.read ? "Read" : "Unread"}
                    </span>
                  </div>

                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-grey-60">
                    {item.body}
                  </p>

                  {item.createdAt && (
                    <p className="mt-3 text-xs text-grey-60">
                      {item.createdAt}
                    </p>
                  )}
                {role === "student" && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {!item.read && (
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() =>
                            void mutateNotification(item.id, "read")
                          }
                          className="rounded-lg border border-grey-30 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                        >
                          Mark as read
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          void mutateNotification(item.id, "delete")
                        }
                        className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}