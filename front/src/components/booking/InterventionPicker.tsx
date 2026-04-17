"use client";

import { useInterventions } from "@/hooks/useInterventions";
import { useBookingStore } from "@/stores/booking";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDuration } from "@/lib/timeUtils";

export default function InterventionPicker() {
  const { data: interventions, isLoading } = useInterventions();
  const { interventionIds, toggleIntervention } = useBookingStore();

  if (isLoading || !interventions?.length) return null;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Interventions (optionnelles)</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {interventions.map((intervention) => {
          const checked = interventionIds.includes(intervention.id);
          return (
            <label
              key={intervention.id}
              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                checked ? "border-primary bg-primary/5" : "hover:bg-muted/50"
              }`}
            >
              <Checkbox
                checked={checked}
                onCheckedChange={() => toggleIntervention(intervention.id)}
                className="mt-0.5"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium">{intervention.name}</p>
                {intervention.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {intervention.description}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-0.5">
                  Durée estimée : {formatDuration(intervention.estimatedDuration || 0)}
                </p>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
