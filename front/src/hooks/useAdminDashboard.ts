import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { DashboardData } from "@/types/api";

export function useAdminDashboard() {
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => api.get<DashboardData>("/api/admin/dashboard?limit=5").then((r) => r.data),
  });
}
