"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth";

function AuthSkeleton() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="w-full max-w-md space-y-4 animate-pulse">
        <div className="h-8 bg-muted rounded w-1/3" />
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-4 bg-muted rounded w-2/3" />
        <div className="h-32 bg-muted rounded w-full" />
      </div>
    </div>
  );
}

export default function AuthGuard({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const router = useRouter();
  const { token, isAdmin, _hasHydrated } = useAuthStore();

  useEffect(() => {
    if (!_hasHydrated) return;

    if (!token) {
      router.replace("/login");
      return;
    }
    if (requireAdmin && !isAdmin()) {
      router.replace("/dashboard");
    }
  }, [_hasHydrated, token, requireAdmin, router, isAdmin]);

  if (!_hasHydrated) return <AuthSkeleton />;
  if (!token) return <AuthSkeleton />;
  if (requireAdmin && !isAdmin()) return <AuthSkeleton />;

  return <>{children}</>;
}
