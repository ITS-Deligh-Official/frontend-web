import axios from "axios";
import { toast } from "sonner";
import { post } from "./api";
import { API_ENDPOINTS } from "@/lib/constants";
import { FRONTEND_API_ENDPOINTS } from "@/lib/config/shared";
import type {
  LoginPayload,
  SignupPayload,
  ForgotPasswordPayload,
  ResetPasswordPayload,
  AuthResponse,
} from "@/types/auth";
import type { ApiResponse } from "@/types/api";

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await axios.post<ApiResponse<AuthResponse>>(
      FRONTEND_API_ENDPOINTS.session,
      payload,
      {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      },
    );
    if (!data.success || !data.data)
      throw new Error(data.message ?? "Unable to log in.");
    return data.data;
  },
  async signup(payload: SignupPayload): Promise<{ message?: string }> {
    try {
      const { data } = await axios.post<ApiResponse<{ message?: string }>>(
        FRONTEND_API_ENDPOINTS.register,
        payload,
        {
          withCredentials: true,
          headers: { "Content-Type": "application/json" },
        },
      );
      if (!data.success)
        throw new Error(data.message ?? "Unable to create account.");
      return data.data ?? { message: data.message };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const code=error.response?.status;
        if(code===503) throw new Error("Email delivery is temporarily unavailable. Please try again later.");
        if(code===504||code===502) throw new Error("Registration service is temporarily unavailable.");
        if(code===400||code===409||code===422) throw new Error("Registration details could not be accepted. Check your email and fields, or try signing in.");
        if(code===403) throw new Error("Registration request was rejected. Reload the page and retry.");
      }
      throw error;
    }
  },
  forgotPassword: (payload: ForgotPasswordPayload) =>
    post<{ message: string }>(API_ENDPOINTS.forgotPassword, payload),
  resetPassword: (payload: ResetPasswordPayload) =>
    post<{ message: string }>(API_ENDPOINTS.resetPassword, payload),
  verifyEmail: (token: string) =>
    post<{ message: string }>(API_ENDPOINTS.verifyEmail, { token }),
  resendVerification: (email: string) =>
    post<{ message: string }>(API_ENDPOINTS.resendVerification, { email }),
  completeProfile: (payload: Record<string, unknown>) =>
    post<AuthResponse["user"]>(API_ENDPOINTS.completeProfile, payload),
  async logout(): Promise<void> {
    const response = await axios.post(
      FRONTEND_API_ENDPOINTS.logout,
      undefined,
      {
        withCredentials: true,
        timeout: 120000,
      },
    );

    const result = response.data;

    if (
      result?.success !== true ||
      result.data?.localCredentialsCleared !== true ||
      typeof result.data?.serverRevocationConfirmed !== "boolean"
    ) {
      throw new Error("Local logout could not be confirmed.");
    }

    if (!result.data.serverRevocationConfirmed) {
      toast.warning(
        "Signed out locally. Server session revocation could not be confirmed.",
      );
    }
  },
};
