import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { GalleryCategory, GalleryPhoto } from "@/types/api";

// --- Categories ---

export function useAdminGalleryCategories() {
  return useQuery({
    queryKey: ["admin", "gallery", "categories"],
    queryFn: () =>
      api
        .get<GalleryCategory[]>("/api/admin/gallery/categories")
        .then((r) => r.data),
  });
}

export function useCreateGalleryCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name: string; position?: number }) =>
      api
        .post<GalleryCategory>("/api/admin/gallery/categories", data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "categories"] });
      qc.invalidateQueries({ queryKey: ["gallery", "categories"] });
    },
  });
}

export function useUpdateGalleryCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; name?: string; position?: number }) =>
      api
        .put<GalleryCategory>(`/api/admin/gallery/categories/${id}`, data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "categories"] });
      qc.invalidateQueries({ queryKey: ["gallery", "categories"] });
    },
  });
}

export function useDeleteGalleryCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/gallery/categories/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "categories"] });
      qc.invalidateQueries({ queryKey: ["gallery", "categories"] });
    },
  });
}

// --- Photos ---

export function useAdminGalleryPhotos() {
  return useQuery({
    queryKey: ["admin", "gallery", "photos"],
    queryFn: () =>
      api
        .get<GalleryPhoto[]>("/api/admin/gallery/photos")
        .then((r) => r.data),
  });
}

export function useUploadGalleryPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      api
        .post<GalleryPhoto>("/api/admin/gallery/photos", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "photos"] });
      qc.invalidateQueries({ queryKey: ["gallery", "photos"] });
    },
  });
}

export function useUpdateGalleryPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; alt?: string | null; position?: number }) =>
      api
        .put<GalleryPhoto>(`/api/admin/gallery/photos/${id}`, data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "photos"] });
      qc.invalidateQueries({ queryKey: ["gallery", "photos"] });
    },
  });
}

export function useDeleteGalleryPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      api.delete(`/api/admin/gallery/photos/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "photos"] });
      qc.invalidateQueries({ queryKey: ["gallery", "photos"] });
    },
  });
}

export function useAddCategoryToPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ photoId, categoryId }: { photoId: number; categoryId: number }) =>
      api
        .post<GalleryPhoto>(
          `/api/admin/gallery/photos/${photoId}/categories/${categoryId}`
        )
        .then((r) => r.data),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "photos"] }),
  });
}

export function useRemoveCategoryFromPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ photoId, categoryId }: { photoId: number; categoryId: number }) =>
      api
        .delete(
          `/api/admin/gallery/photos/${photoId}/categories/${categoryId}`
        )
        .then((r) => r.data),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["admin", "gallery", "photos"] }),
  });
}
