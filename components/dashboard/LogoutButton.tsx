"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/store/authStore";
import { ROUTES } from "@/lib/constants";

export default function LogoutButton() {
  const router = useRouter();
  const logout = useAuthStore(state => state.logout);

  const busy = useRef(false);
  const [pending, setPending] = useState(false);

  async function signOut() {
    if (busy.current) return;

    busy.current = true;
    setPending(true);

    try {
      await logout();

      router.replace(ROUTES.login);
      router.refresh();
    } catch {
      toast.error(
        "Sign-out could not be confirmed. Please try again.",
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      aria-label="Log out"
      disabled={pending}
      onClick={() => void signOut()}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-grey-60 hover:bg-grey-10 hover:text-primary disabled:opacity-50"
    >
      <LogOut className="h-4 w-4" />
      <span className="hidden lg:inline">
        {pending ? "Signing out..." : "Log out"}
      </span>
    </button>
  );
}