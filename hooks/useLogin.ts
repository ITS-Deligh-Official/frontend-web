"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { authService } from "@/services/auth.service";
import { getRoleHome } from "@/lib/constants";
import { useAuthStore } from "@/store/authStore";
import type { LoginPayload, AuthResponse } from "@/types/auth";

function safeRedirect(value: string | null, fallback: string): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(value) ||
    /%2f|%5c|%25|%0[0-9a-f]|%1[0-9a-f]|%7f/i.test(value)
  ) {
    return fallback;
  }

  try {
    const origin = window.location.origin;
    const destination = new URL(value, origin);

    if (destination.origin !== origin) return fallback;

    const path = destination.pathname;

    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      /[\\\u0000-\u001f\u007f]/.test(path)
    ) {
      return fallback;
    }

    if (
      path === "/api" ||
      path.startsWith("/api/") ||
      path === "/login" ||
      path === "/signup" ||
      path === "/forgot-password" ||
      path === "/reset-password"
    ) {
      return fallback;
    }

    return destination.pathname + destination.search + destination.hash;
  } catch {
    return fallback;
  }
}
function messageFrom(error: unknown): string {
  if (axiosLike(error)?.message) return axiosLike(error)!.message!;
  return error instanceof Error
    ? error.message
    : "Unable to log in. Please try again.";
}
function axiosLike(error: unknown): { message?: string } | undefined {
  if (typeof error !== "object" || error === null || !("response" in error))
    return;
  return (error as { response?: { data?: { message?: string } } }).response
    ?.data;
}

export function useLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function login(payload: LoginPayload): Promise<AuthResponse> {
    setIsSubmitting(true);
    try {
      const session = await authService.login(payload);
      if (!session?.user)
        throw new Error(
          "Login succeeded but user information was not received.",
        );
      setSession(session);
      toast.success("Welcome back!");
      if (searchParams.get("error") === "google_connect_required" && ["student","trainer","recruiter"].includes(session.user.role) && session.user.roles.every(role => ["student","trainer","recruiter"].includes(role))) {
        router.replace("/account-security/google");
        return session;
      }
      router.replace(
        safeRedirect(
          searchParams.get("redirect"),
          getRoleHome(session.user.role),
        ),
      );
      return session;
    } catch (error) {
      const message = messageFrom(error);
      toast.error(message);
      throw new Error(message);
    } finally {
      setIsSubmitting(false);
    }
  }
  return { login, isSubmitting };
}
