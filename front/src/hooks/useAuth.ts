import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import type { User } from "@/types/api";
import type {
  LoginFormValues,
  RegisterFormValues,
  ForgotPasswordFormValues,
  ResetPasswordFormValues,
} from "@/schemas/auth";

interface TokenResponse {
  token: string;
  refresh_token: string;
}

export function useLogin() {
  const { setToken, setRefreshToken, setUser } = useAuthStore();
  const router = useRouter();

  return useMutation({
    mutationFn: async ({ email, password }: LoginFormValues) => {
      const { data: auth } = await api.post<TokenResponse>("/api/auth/login", {
        username: email,
        password,
      });

      // Decode JWT payload to extract roles (not returned by /api/me)
      const jwtPayload = JSON.parse(atob(auth.token.split(".")[1]));
      const roles: string[] = jwtPayload.roles ?? [];

      // Pass token explicitly in header — sessionStorage pas encore à jour
      const { data: profile } = await api.get<User>("/api/me", {
        headers: { Authorization: `Bearer ${auth.token}` },
      });

      return { ...auth, profile, roles };
    },
    onSuccess: (data) => {
      setToken(data.token);
      setRefreshToken(data.refresh_token);
      setUser({
        id: data.profile.id,
        email: data.profile.email,
        firstName: data.profile.firstName,
        lastName: data.profile.lastName,
        roles: data.roles,
      });
      router.push(data.roles.includes("ROLE_ADMIN") ? "/admin" : "/dashboard");
    },
  });
}

export function useRegister() {
  const router = useRouter();

  return useMutation({
    mutationFn: ({ confirmPassword, ...data }: RegisterFormValues) =>
      api.post("/api/auth/register", data).then((r) => r.data),
    onSuccess: () => {
      router.push("/login?registered=1");
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (data: ForgotPasswordFormValues) =>
      api.post("/api/auth/forgot-password", data).then((r) => r.data),
  });
}

export function useResetPassword() {
  const router = useRouter();

  return useMutation({
    mutationFn: ({
      token,
      password,
    }: ResetPasswordFormValues & { token: string }) =>
      api
        .post("/api/auth/reset-password", { token, password })
        .then((r) => r.data),
    onSuccess: () => {
      router.push("/login");
    },
  });
}
