"use client";

import { useState } from "react";
import { useGalleryCategories, useGalleryPhotos } from "@/hooks/useGallery";
import { cn } from "@/lib/utils";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";

export default function GalleriePage() {
  const { data: categories } = useGalleryCategories();
  const [activeSlug, setActiveSlug] = useState<string | undefined>(undefined);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const { data: photos, isLoading } = useGalleryPhotos(activeSlug);

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight mb-2">Galerie</h1>
      <p className="text-muted-foreground mb-8">Photos de l&apos;atelier et des réalisations.</p>

      {/* Filtres */}
      {categories && categories.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-8">
          <button
            onClick={() => setActiveSlug(undefined)}
            className={cn(
              "px-4 py-1.5 rounded-full text-sm border transition-colors",
              activeSlug === undefined
                ? "bg-foreground text-background border-foreground"
                : "border-border hover:bg-muted"
            )}
          >
            Tout
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveSlug(cat.slug)}
              className={cn(
                "px-4 py-1.5 rounded-full text-sm border transition-colors",
                activeSlug === cat.slug
                  ? "bg-foreground text-background border-foreground"
                  : "border-border hover:bg-muted"
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {isLoading && (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      )}

      {!isLoading && photos?.length === 0 && (
        <p className="text-sm text-muted-foreground">Aucune photo dans cette catégorie.</p>
      )}

      {/* Grille */}
      <div className="columns-2 sm:columns-3 lg:columns-4 gap-3 space-y-3">
        {photos?.map((photo) => (
          <img
            key={photo.id}
            src={`${apiUrl}/uploads/gallery/${photo.filename}`}
            alt={photo.alt ?? ""}
            className="w-full rounded-lg cursor-zoom-in break-inside-avoid hover:opacity-90 transition-opacity"
            onClick={() => setLightbox(`${apiUrl}/uploads/gallery/${photo.filename}`)}
          />
        ))}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <img
            src={lightbox}
            alt=""
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="absolute top-4 right-4 text-white text-2xl leading-none"
            onClick={() => setLightbox(null)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
