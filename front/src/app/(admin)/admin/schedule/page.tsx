"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useAdminSchedule,
  useUpdateDaySchedule,
  useAdminClosures,
  useCreateClosure,
  useDeleteClosure,
  useAdminOpenings,
  useCreateOpening,
  useDeleteOpening,
} from "@/hooks/useAdminSchedule";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const DAY_NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const closureSchema = z
  .object({
    isFullDay: z.boolean(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    date: z.string().optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    reason: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isFullDay) {
      if (!data.startDate) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["startDate"], message: "Requis" });
      if (!data.endDate) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "Requis" });
    } else {
      if (!data.date) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["date"], message: "Requis" });
      if (!data.startTime) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["startTime"], message: "Requis" });
      if (!data.endTime) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endTime"], message: "Requis" });
    }
  });

const openingSchema = z.object({
  date: z.string().min(1, "Date requise"),
  openTime: z.string().min(1, "Requis"),
  closeTime: z.string().min(1, "Requis"),
  hasBreak: z.boolean(),
  breakStartTime: z.string().optional(),
  breakEndTime: z.string().optional(),
  reason: z.string().optional(),
});

type ClosureForm = z.infer<typeof closureSchema>;
type OpeningForm = z.infer<typeof openingSchema>;

function ScheduleTab() {
  const { data: schedule, isLoading } = useAdminSchedule();
  const { mutate: updateDay } = useUpdateDaySchedule();
  const [breakEnabled, setBreakEnabled] = useState<Record<number, boolean>>({});

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  return (
    <div className="space-y-2">
      {schedule?.map((day) => {
        const hasBreak = breakEnabled[day.dayOfWeek] ?? !!(day.breakStartTime && day.breakEndTime);

        return (
          <Card key={day.dayOfWeek}>
            <CardContent className="pt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="w-28 font-medium text-sm">{DAY_NAMES[day.dayOfWeek]}</div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={day.isOpen}
                  onCheckedChange={(isOpen) =>
                    updateDay({ dayOfWeek: day.dayOfWeek, isOpen })
                  }
                />
                <span className="text-sm text-muted-foreground">
                  {day.isOpen ? "Ouvert" : "Fermé"}
                </span>
              </div>

              {day.isOpen && (
                <>
                  <div className="flex items-center gap-2">
                    <Input
                      type="time"
                      defaultValue={day.openTime ?? "09:00"}
                      className="w-28"
                      onBlur={(e) =>
                        updateDay({
                          dayOfWeek: day.dayOfWeek,
                          isOpen: true,
                          openTime: e.target.value,
                          closeTime: day.closeTime,
                          breakStartTime: hasBreak ? day.breakStartTime : null,
                          breakEndTime: hasBreak ? day.breakEndTime : null,
                        })
                      }
                    />
                    <span className="text-muted-foreground text-sm">→</span>
                    <Input
                      type="time"
                      defaultValue={day.closeTime ?? "18:00"}
                      className="w-28"
                      onBlur={(e) =>
                        updateDay({
                          dayOfWeek: day.dayOfWeek,
                          isOpen: true,
                          openTime: day.openTime,
                          closeTime: e.target.value,
                          breakStartTime: hasBreak ? day.breakStartTime : null,
                          breakEndTime: hasBreak ? day.breakEndTime : null,
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`break-${day.dayOfWeek}`}
                      checked={hasBreak}
                      className="cursor-pointer"
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        setBreakEnabled((prev) => ({ ...prev, [day.dayOfWeek]: enabled }));
                        if (!enabled) {
                          updateDay({
                            dayOfWeek: day.dayOfWeek,
                            isOpen: true,
                            openTime: day.openTime,
                            closeTime: day.closeTime,
                            breakStartTime: null,
                            breakEndTime: null,
                          });
                        }
                      }}
                    />
                    <label htmlFor={`break-${day.dayOfWeek}`} className="text-sm text-muted-foreground cursor-pointer">
                      Pause déjeuner
                    </label>
                  </div>

                  {hasBreak && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Pause :</span>
                      <Input
                        type="time"
                        defaultValue={day.breakStartTime ?? "12:00"}
                        className="w-28"
                        onBlur={(e) =>
                          updateDay({
                            dayOfWeek: day.dayOfWeek,
                            isOpen: true,
                            openTime: day.openTime,
                            closeTime: day.closeTime,
                            breakStartTime: e.target.value,
                            breakEndTime: day.breakEndTime,
                          })
                        }
                      />
                      <span className="text-muted-foreground text-sm">→</span>
                      <Input
                        type="time"
                        defaultValue={day.breakEndTime ?? "13:30"}
                        className="w-28"
                        onBlur={(e) =>
                          updateDay({
                            dayOfWeek: day.dayOfWeek,
                            isOpen: true,
                            openTime: day.openTime,
                            closeTime: day.closeTime,
                            breakStartTime: day.breakStartTime,
                            breakEndTime: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function ClosuresTab() {
  const { data: closures, isLoading } = useAdminClosures();
  const { mutate: create, isPending } = useCreateClosure();
  const { mutate: deleteItem } = useDeleteClosure();
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<ClosureForm>({
    resolver: zodResolver(closureSchema),
    defaultValues: { isFullDay: true },
  });

  const isFullDay = useWatch({ control, name: "isFullDay" });

  const onSubmit = (data: ClosureForm) => {
    const payload = data.isFullDay
      ? ({ isFullDay: true, startDate: data.startDate!, endDate: data.endDate!, reason: data.reason } as const)
      : ({ isFullDay: false, date: data.date!, startTime: data.startTime!, endTime: data.endTime!, reason: data.reason } as const);
    create(payload, { onSuccess: () => reset({ isFullDay: true }) });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ajouter une fermeture</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex items-center gap-2">
              <Switch
                checked={isFullDay ?? true}
                onCheckedChange={(val) => setValue("isFullDay", val)}
              />
              <label className="text-sm font-medium cursor-pointer">Journée complète</label>
            </div>

            <div className="flex flex-wrap gap-3 items-end">
              {isFullDay ? (
                <>
                  <div className="space-y-1">
                    <Label>Début</Label>
                    <Input type="date" {...register("startDate")} className="w-40" />
                    {errors.startDate && <p className="text-xs text-destructive">{errors.startDate.message}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label>Fin</Label>
                    <Input type="date" {...register("endDate")} className="w-40" />
                    {errors.endDate && <p className="text-xs text-destructive">{errors.endDate.message}</p>}
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1">
                    <Label>Date</Label>
                    <Input type="date" {...register("date")} className="w-40" />
                    {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label>Heure début</Label>
                    <Input type="time" {...register("startTime")} className="w-28" />
                    {errors.startTime && <p className="text-xs text-destructive">{errors.startTime.message}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label>Heure fin</Label>
                    <Input type="time" {...register("endTime")} className="w-28" />
                    {errors.endTime && <p className="text-xs text-destructive">{errors.endTime.message}</p>}
                  </div>
                </>
              )}
              <div className="space-y-1">
                <Label>Motif (optionnel)</Label>
                <Input {...register("reason")} className="w-52" />
              </div>
            </div>

            <Button type="submit" disabled={isPending}>Ajouter</Button>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Type</th>
                <th className="text-left px-4 py-2 font-medium">Période</th>
                <th className="text-left px-4 py-2 font-medium">Motif</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {closures?.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 text-muted-foreground">
                    {c.isFullDay ? "Journée complète" : "Partielle"}
                  </td>
                  <td className="px-4 py-3">
                    {c.isFullDay ? (
                      <>
                        {new Date(c.startDatetime).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                        {c.startDatetime.slice(0, 10) !== c.endDatetime.slice(0, 10) && (
                          <> → {new Date(c.endDatetime).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</>
                        )}
                      </>
                    ) : (
                      <>
                        {new Date(c.startDatetime).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                        {" — "}
                        {new Date(c.startDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                        {" → "}
                        {new Date(c.endDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{c.reason ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(c.id)}>
                      Supprimer
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette fermeture ?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget !== null) deleteItem(deleteTarget); setDeleteTarget(null); }}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OpeningsTab() {
  const { data: openings, isLoading } = useAdminOpenings();
  const { mutate: create, isPending } = useCreateOpening();
  const { mutate: deleteItem } = useDeleteOpening();
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<OpeningForm>({
    resolver: zodResolver(openingSchema),
    defaultValues: { hasBreak: false },
  });

  const hasBreak = useWatch({ control, name: "hasBreak" });

  const onSubmit = (data: OpeningForm) => {
    create(
      {
        date: data.date,
        openTime: data.openTime,
        closeTime: data.closeTime,
        breakStartTime: data.hasBreak ? (data.breakStartTime ?? null) : null,
        breakEndTime: data.hasBreak ? (data.breakEndTime ?? null) : null,
        reason: data.reason,
      },
      { onSuccess: () => reset({ hasBreak: false }) }
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ajouter une ouverture exceptionnelle</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="space-y-1">
                <Label>Date</Label>
                <Input type="date" {...register("date")} className="w-40" />
                {errors.date && <p className="text-xs text-destructive">{errors.date.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Ouverture</Label>
                <Input type="time" {...register("openTime")} className="w-28" />
                {errors.openTime && <p className="text-xs text-destructive">{errors.openTime.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Fermeture</Label>
                <Input type="time" {...register("closeTime")} className="w-28" />
                {errors.closeTime && <p className="text-xs text-destructive">{errors.closeTime.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Motif (optionnel)</Label>
                <Input {...register("reason")} className="w-52" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={hasBreak ?? false}
                onCheckedChange={(val) => setValue("hasBreak", val)}
              />
              <label className="text-sm font-medium cursor-pointer">Pause déjeuner</label>
            </div>

            {hasBreak && (
              <div className="flex flex-wrap gap-3 items-end">
                <div className="space-y-1">
                  <Label>Début pause</Label>
                  <Input type="time" {...register("breakStartTime")} className="w-28" />
                </div>
                <div className="space-y-1">
                  <Label>Fin pause</Label>
                  <Input type="time" {...register("breakEndTime")} className="w-28" />
                </div>
              </div>
            )}

            <Button type="submit" disabled={isPending}>Ajouter</Button>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Date</th>
                <th className="text-left px-4 py-2 font-medium">Horaires</th>
                <th className="text-left px-4 py-2 font-medium">Motif</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {openings?.map((o) => (
                <tr key={o.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    {new Date(o.startDatetime).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                  </td>
                  <td className="px-4 py-3">
                    {new Date(o.startDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    {" → "}
                    {new Date(o.endDatetime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    {o.breakStartTime && o.breakEndTime && (
                      <span className="ml-2 text-muted-foreground">
                        (pause : {o.breakStartTime} → {o.breakEndTime})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{o.reason ?? "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(o.id)}>
                      Supprimer
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette ouverture ?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteTarget !== null) deleteItem(deleteTarget); setDeleteTarget(null); }}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function AdminSchedulePage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-semibold">Horaires</h1>
      <Tabs defaultValue="schedule">
        <TabsList>
          <TabsTrigger value="schedule">Horaires normaux</TabsTrigger>
          <TabsTrigger value="closures">Fermetures</TabsTrigger>
          <TabsTrigger value="openings">Ouvertures exceptionnelles</TabsTrigger>
        </TabsList>
        <TabsContent value="schedule" className="mt-4">
          <ScheduleTab />
        </TabsContent>
        <TabsContent value="closures" className="mt-4">
          <ClosuresTab />
        </TabsContent>
        <TabsContent value="openings" className="mt-4">
          <OpeningsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
