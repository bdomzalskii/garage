"use client";

import { useRef, useState } from "react";
import { z } from "zod";
import {
  useAdminGalleryCategories,
  useCreateGalleryCategory,
  useUpdateGalleryCategory,
  useDeleteGalleryCategory,
  useAdminGalleryPhotos,
  useUploadGalleryPhoto,
  useUpdateGalleryPhoto,
  useDeleteGalleryPhoto,
  useAddCategoryToPhoto,
  useRemoveCategoryFromPhoto,
} from "@/hooks/useAdminGallery";
import type { GalleryCategory, GalleryPhoto } from "@/types/api";
import ItemDialog from "@/components/admin/ItemDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";

const categorySchema = z.object({
  name: z.string().min(1, "Nom requis"),
  position: z.coerce.number().int().min(0),
});

const CATEGORY_FIELDS = [
  { name: "name", label: "Nom", required: true },
  { name: "position", label: "Position", type: "number" as const },
];

// --- Categories tab ---

function CategoriesTab() {
  const { data: categories, isLoading } = useAdminGalleryCategories();
  const { mutate: create, isPending: creating } = useCreateGalleryCategory();
  const { mutate: update, isPending: updating } = useUpdateGalleryCategory();
  const { mutate: deleteItem } = useDeleteGalleryCategory();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GalleryCategory | null>(null);

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          Nouvelle catégorie
        </Button>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium w-8">#</th>
              <th className="text-left px-4 py-2 font-medium">Nom</th>
              <th className="text-left px-4 py-2 font-medium">Slug</th>
              <th className="text-left px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {categories?.map((cat) => (
              <tr key={cat.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 text-muted-foreground">{cat.position}</td>
                <td className="px-4 py-3 font-medium">{cat.name}</td>
                <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{cat.slug}</td>
                <td className="px-4 py-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setEditing(cat); setDialogOpen(true); }}
                  >
                    Modifier
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(cat)}>
                    Supprimer
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ItemDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={(data) => {
          if (editing) {
            update({ id: editing.id, ...data }, { onSuccess: () => setDialogOpen(false) });
          } else {
            create(data, { onSuccess: () => setDialogOpen(false) });
          }
        }}
        isPending={creating || updating}
        title={editing ? "Modifier la catégorie" : "Nouvelle catégorie"}
        fields={CATEGORY_FIELDS}
        schema={categorySchema}
        defaultValues={editing ? { name: editing.name, position: editing.position } : { position: categories?.length ?? 0 }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {deleteTarget?.name} » ?</AlertDialogTitle>
            <AlertDialogDescription>Les photos liées ne seront pas supprimées.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget) deleteItem(deleteTarget.id); setDeleteTarget(null); }}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// --- Photo category panel ---

function PhotoCategoryPanel({ photo }: { photo: GalleryPhoto }) {
  const { data: allCats } = useAdminGalleryCategories();
  const { mutate: addCat } = useAddCategoryToPhoto();
  const { mutate: removeCat } = useRemoveCategoryFromPhoto();
  const [selectedId, setSelectedId] = useState<string>("");

  const linkedIds = new Set(photo.categories.map((c) => c.id));
  const available = allCats?.filter((c) => !linkedIds.has(c.id));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">Catégories</p>
        {photo.categories.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {photo.categories.map((c) => (
              <Badge key={c.id} variant="secondary" className="gap-1">
                {c.name}
                <button
                  onClick={() => removeCat({ photoId: photo.id, categoryId: c.id })}
                  className="ml-1 hover:text-destructive"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Aucune catégorie.</p>
        )}
      </div>

      {available?.length ? (
        <div className="flex gap-2">
          <Select value={selectedId} onValueChange={(v) => setSelectedId(v ?? "")}>
            <SelectTrigger className="flex-1">
              <SelectValue>
                {available.find((c) => String(c.id) === selectedId)?.name ?? "Ajouter une catégorie…"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {available.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            disabled={!selectedId}
            onClick={() => {
              addCat({ photoId: photo.id, categoryId: Number(selectedId) });
              setSelectedId("");
            }}
          >
            Ajouter
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// --- Photos tab ---

function PhotosTab() {
  const { data: photos, isLoading } = useAdminGalleryPhotos();
  const { data: categories } = useAdminGalleryCategories();
  const { mutate: upload, isPending: uploading } = useUploadGalleryPhoto();
  const { mutate: deletePhoto } = useDeleteGalleryPhoto();

  const [catPanel, setCatPanel] = useState<GalleryPhoto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GalleryPhoto | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;

    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("position", String(photos?.length ?? 0));
      upload(fd);
    }
    e.target.value = "";
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{photos?.length ?? 0} photo(s)</p>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            {uploading ? "Envoi…" : "Ajouter des photos"}
          </Button>
        </div>
      </div>

      {!categories?.length && (
        <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2">
          Créez d&apos;abord des catégories dans l&apos;onglet Catégories pour les associer aux photos.
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {photos?.map((photo) => (
          <div key={photo.id} className="group relative rounded-lg border overflow-hidden">
            <img
              src={`${apiUrl}/uploads/gallery/${photo.filename}`}
              alt={photo.alt ?? ""}
              className="w-full aspect-square object-cover"
            />
            <div className="p-2 space-y-1">
              {photo.categories.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {photo.categories.map((c) => (
                    <Badge key={c.id} variant="secondary" className="text-xs">
                      {c.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Sans catégorie</p>
              )}
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-xs"
                  onClick={() => setCatPanel(photo)}
                >
                  Catégories
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="text-xs"
                  onClick={() => setDeleteTarget(photo)}
                >
                  ×
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!catPanel} onOpenChange={(o) => !o && setCatPanel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catégories de la photo</DialogTitle>
          </DialogHeader>
          {catPanel && <PhotoCategoryPanel photo={catPanel} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette photo ?</AlertDialogTitle>
            <AlertDialogDescription>Le fichier sera définitivement supprimé.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget) deletePhoto(deleteTarget.id); setDeleteTarget(null); }}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// --- Main page ---

export default function AdminGalleryPage() {
  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-semibold">Galerie</h1>

      <Tabs defaultValue="photos">
        <TabsList>
          <TabsTrigger value="photos">Photos</TabsTrigger>
          <TabsTrigger value="categories">Catégories</TabsTrigger>
        </TabsList>
        <TabsContent value="photos" className="mt-4">
          <PhotosTab />
        </TabsContent>
        <TabsContent value="categories" className="mt-4">
          <CategoriesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
