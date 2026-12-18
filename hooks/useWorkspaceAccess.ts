"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { usePathname } from "next/navigation";

import {
  getWorkspaceAccess,
  type WorkspaceAccess,
} from "@/services/workspace-access.service";

import type { DashboardRole } from "@/data/dashboardNav";

type AccessState = {
  role: DashboardRole | null;
  data: WorkspaceAccess | null;
  loading: boolean;
  error: string;
};

const REFRESH_INTERVAL = 60000;
const REQUEST_TIMEOUT = 60000;

export function useWorkspaceAccess(
  role: DashboardRole | null,
) {
  const pathname = usePathname();

  const [state, setState] = useState<AccessState>({
    role: null,
    data: null,
    loading: true,
    error: "",
  });

  const [revision, setRevision] = useState(0);

  const previousIdentity = useRef<string | null>(null);

  const reload = useCallback(() => {
    setState({
      role,
      data: null,
      loading: true,
      error: "",
    });

    setRevision(value => value + 1);
  }, [role]);

  useEffect(() => {
    if (!role) {
      setState({
        role,
        data: null,
        loading: false,
        error: "Unknown workspace configuration.",
      });

      return;
    }

    let disposed = false;
    let active: AbortController | null = null;

    async function refresh() {
      if (
        disposed ||
        active ||
        document.visibilityState === "hidden"
      ) {
        return;
      }

      const controller = new AbortController();
      active = controller;

      const timeout = window.setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT,
      );

      try {
        const data = await getWorkspaceAccess(
          controller.signal,
        );

        if (
          disposed ||
          active !== controller ||
          controller.signal.aborted
        ) {
          return;
        }

        if (
          previousIdentity.current !== null &&
          previousIdentity.current !== data.userId
        ) {
          throw new Error(
            "Account identity changed. Reload the application before continuing.",
          );
        }

        previousIdentity.current = data.userId;

        setState({
          role,
          data,
          loading: false,
          error: "",
        });
      } catch (error) {
        if (
          disposed ||
          active !== controller
        ) {
          return;
        }

        setState({
          role,
          data: null,
          loading: false,
          error: controller.signal.aborted
            ? "Workspace permission verification timed out."
            : error instanceof Error
              ? error.message
              : "Workspace permissions are unavailable.",
        });
      } finally {
        window.clearTimeout(timeout);

        if (active === controller) {
          active = null;
        }
      }
    }

    function visibilityChanged() {
      if (document.visibilityState === "hidden") {
        const pending = active;
        active = null;
        pending?.abort();

        setState({
          role,
          data: null,
          loading: true,
          error: "",
        });
      } else {
        void refresh();
      }
    }

    function focusChanged() {
      void refresh();
    }

    setState({
      role,
      data: null,
      loading: true,
      error: "",
    });

    void refresh();

    const interval = window.setInterval(
      () => void refresh(),
      REFRESH_INTERVAL,
    );

    document.addEventListener(
      "visibilitychange",
      visibilityChanged,
    );

    window.addEventListener("focus", focusChanged);

    return () => {
      disposed = true;

      const pending = active;
      active = null;
      pending?.abort();

      window.clearInterval(interval);

      document.removeEventListener(
        "visibilitychange",
        visibilityChanged,
      );

      window.removeEventListener(
        "focus",
        focusChanged,
      );
    };
  }, [role, pathname, revision]);

  const current =
    state.role === role
      ? state
      : {
          role,
          data: null,
          loading: true,
          error: "",
        };

  return {
    ...current,
    reload,
  };
}