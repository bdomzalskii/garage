"use client";

import { useState } from "react";
import { useFaq } from "@/hooks/useFaq";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export default function FaqPage() {
  const { data: items, isLoading } = useFaq();
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight mb-2">Foire aux questions</h1>
      <p className="text-muted-foreground mb-8">
        Retrouvez les réponses aux questions les plus fréquentes.
      </p>

      {isLoading && (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      )}

      <div className="divide-y border rounded-lg overflow-hidden">
        {items?.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id}>
              <button
                className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-muted/40 transition-colors"
                onClick={() => setOpenId(isOpen ? null : item.id)}
                aria-expanded={isOpen}
              >
                <span className="font-medium pr-4">{item.question}</span>
                <ChevronDownIcon
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                    isOpen && "rotate-180"
                  )}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pt-1 text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
