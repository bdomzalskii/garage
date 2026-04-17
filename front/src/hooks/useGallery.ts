import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import type { GalleryCategory, GalleryPhoto } from "@/types/api";

export function useGalleryCategories() {
  return useQuery({
    queryKey: ["gallery", "categories"],
    queryFn: () =>
      api.get<GalleryCategory[]>("/api/gallery/categories").then((r) => r.data),
    staleTime: 10 * 60 * 1000,
  });
}

export function useGalleryPhotos(categorySlug?: string) {
  return useQuery({
    queryKey: ["gallery", "photos", categorySlug ?? "all"],
    queryFn: () =>
      api
        .get<GalleryPhoto[]>("/api/gallery", {
          params: categorySlug ? { category: categorySlug } : undefined,
        })
        .then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
}
