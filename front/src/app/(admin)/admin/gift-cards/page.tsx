"use client";

import { useState } from "react";
import {
  useAdminGiftCards,
  useCreateAdminGiftCard,
  useDisableGiftCard,
  useEnableGiftCard,
} from "@/hooks/useAdminGiftCards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "En attente",
  active: "Active",
  used: "Utilisée",
  expired: "Expirée",
  disabled: "Désactivée",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  used: "secondary",
  expired: "destructive",
  disabled: "outline",
  pending_payment: "outline",
};

export default function AdminGiftCardsPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createAmount, setCreateAmount] = useState(25);
  const [createRecipientName, setCreateRecipientName] = useState("");
  const [createRecipientEmail, setCreateRecipientEmail] = useState("");

  const { data, isLoading } = useAdminGiftCards({
    page,
    limit: 20,
    status: statusFilter || undefined,
    search: search || undefined,
  });

  const { mutate: createCard, isPending: isCreating } =
    useCreateAdminGiftCard();
  const { mutate: disableCard } = useDisableGiftCard();
  const { mutate: enableCard } = useEnableGiftCard();

  function handleCreate() {
    createCard(
      {
        amount: createAmount,
        recipientName: createRecipientName || undefined,
        recipientEmail: createRecipientEmail || undefined,
      },
      {
        onSuccess: () => {
          setShowCreate(false);
          setCreateAmount(25);
          setCreateRecipientName("");
          setCreateRecipientEmail("");
        },
      }
    );
  }

  const totalPages = data ? Math.ceil(data.total / 20) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Cartes cadeaux</h1>
        <Button onClick={() => setShowCreate(true)}>Créer une carte</Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v === "all" ? "" : v ?? "");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Tous les statuts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="used">Utilisée</SelectItem>
            <SelectItem value="expired">Expirée</SelectItem>
            <SelectItem value="disabled">Désactivée</SelectItem>
          </SelectContent>
        </Select>
        <Input
          placeholder="Rechercher (code, email…)"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-sm"
        />
      </div>

      {/* Table */}
      {isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}

      {data && (
        <>
          <div className="rounded-lg border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Code</th>
                  <th className="text-left px-4 py-2 font-medium">Montant</th>
                  <th className="text-left px-4 py-2 font-medium">Solde</th>
                  <th className="text-left px-4 py-2 font-medium">Statut</th>
                  <th className="text-left px-4 py-2 font-medium">Acheteur</th>
                  <th className="text-left px-4 py-2 font-medium">
                    Destinataire
                  </th>
                  <th className="text-left px-4 py-2 font-medium">
                    Expiration
                  </th>
                  <th className="text-right px-4 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.items.map((card) => (
                  <tr key={card.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs">
                      {card.code ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {card.initialAmount.toLocaleString("fr-FR", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      {card.remainingAmount.toLocaleString("fr-FR", {
                        style: "currency",
                        currency: "EUR",
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          STATUS_VARIANTS[card.status] ?? "outline"
                        }
                      >
                        {STATUS_LABELS[card.status] ?? card.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>{card.buyerName}</div>
                      <div className="text-muted-foreground">
                        {card.buyerEmail}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {card.isGift ? (
                        <>
                          <div>{card.recipientName}</div>
                          <div className="text-muted-foreground">
                            {card.recipientEmail}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {card.expiresAt
                        ? new Date(card.expiresAt).toLocaleDateString("fr-FR")
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {card.status === "active" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => disableCard(card.id)}
                        >
                          Désactiver
                        </Button>
                      )}
                      {card.status === "disabled" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => enableCard(card.id)}
                        >
                          Réactiver
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
              >
                Précédent
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
              >
                Suivant
              </Button>
            </div>
          )}
        </>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Créer une carte cadeau</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Montant (€)</Label>
              <Input
                type="number"
                min={25}
                max={500}
                step={25}
                value={createAmount}
                onChange={(e) => setCreateAmount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Nom du destinataire (optionnel)</Label>
              <Input
                value={createRecipientName}
                onChange={(e) => setCreateRecipientName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Email du destinataire (optionnel)</Label>
              <Input
                type="email"
                value={createRecipientEmail}
                onChange={(e) => setCreateRecipientEmail(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreate(false)}
            >
              Annuler
            </Button>
            <Button onClick={handleCreate} disabled={isCreating}>
              {isCreating ? "Création…" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
