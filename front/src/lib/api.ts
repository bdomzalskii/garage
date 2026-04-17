import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT from Zustand store on each request
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem("auth-store");
    if (raw) {
      const { state } = JSON.parse(raw) as { state: { token: string | null } };
      if (state?.token) {
        config.headers.Authorization = `Bearer ${state.token}`;
      }
    }
  }
  return config;
});

// Refresh token on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const { useAuthStore } = await import("@/stores/auth");
        const refreshToken = useAuthStore.getState().refreshToken;

        if (!refreshToken) throw new Error("No refresh token");

        const { data } = await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL}/api/auth/refresh`,
          { refresh_token: refreshToken }
        );

        useAuthStore.getState().setToken(data.token);
        useAuthStore.getState().setRefreshToken(data.refresh_token);
        original.headers.Authorization = `Bearer ${data.token}`;
        return api(original);
      } catch {
        const { useAuthStore } = await import("@/stores/auth");
        useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
