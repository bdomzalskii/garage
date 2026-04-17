"use client";

import { useState } from "react";
import {
  useAdminUsers,
  useActivateUser,
  useDeactivateUser,
  useAddManualSubscription,
} from "@/hooks/useAdminUsers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const { data, isLoading } = useAdminUsers({
    page,
    search: search || undefined,
  });
  const { mutate: activate } = useActivateUser();
  const { mutate: deactivate } = useDeactivateUser();
  const { mutate: addSubscription, isPending: subPending } = useAddManualSubscription();
  const [subTargetId, setSubTargetId] = useState<number | null>(null);

  const users = data?.items;
  const totalPages = data ? Math.ceil(data.total / data.limit) : 1;

  if (isLoading && !data) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-semibold">Utilisateurs</h1>

      <Input
        placeholder="Rechercher par nom ou email…"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        className="w-72"
      />

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Email</th>
              <th className="text-left px-4 py-2 font-medium">Rôle</th>
              <th className="text-left px-4 py-2 font-medium">Actif</th>
              <th className="text-left px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users?.map((user) => (
              <tr key={user.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">
                  {user.firstName} {user.lastName}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                <td className="px-4 py-3">
                  <Badge variant={user.isSubscribed ? "default" : "secondary"}>
                    {user.isSubscribed ? "Abonné" : "Client"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <Switch
                    checked={user.isActive}
                    onCheckedChange={(checked) =>
                      checked ? activate(user.id) : deactivate(user.id)
                    }
                  />
                </td>
                <td className="px-4 py-3">
                  <AlertDialog>
                    <AlertDialogTrigger
                      className="inline-flex h-7 items-center justify-center rounded-[min(var(--radius-md),12px)] border border-border bg-background px-2.5 text-[0.8rem] font-medium transition-colors hover:bg-muted"
                      onClick={() => setSubTargetId(user.id)}
                    >
                      Abonnement +1 an
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Ajouter un abonnement</AlertDialogTitle>
                        <AlertDialogDescription>
                          Ajouter 1 an d&apos;abonnement à {user.firstName}{" "}
                          {user.lastName} sans paiement Stripe ?
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Annuler</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() =>
                            subTargetId !== null && addSubscription(subTargetId)
                          }
                          disabled={subPending}
                        >
                          Confirmer
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </td>
              </tr>
            ))}
            {users?.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  Aucun utilisateur trouvé.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {data?.total} utilisateur{(data?.total ?? 0) > 1 ? "s" : ""} — page {page}/{totalPages}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Précédent
            </Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              Suivant
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
