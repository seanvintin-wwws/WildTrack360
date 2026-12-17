"use client";

import { useState } from "react";
import type { GrowthMeasurement } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { sydneyDate } from "@/lib/feed-alerts";
import { MAX_FOREARM_MM, MAX_WEIGHT_GRAMS, parseMeasurement } from "@/lib/weigh-in";

/** Correct the date, weight, forearm or note on an existing weigh-in. */
export function EditMeasurementDialog({
  measurement,
  onClose,
  onSaved,
}: {
  measurement: GrowthMeasurement;
  onClose: () => void;
  onSaved: (updated: GrowthMeasurement) => void;
}) {
  const originalDay = sydneyDate(new Date(measurement.date));
  const [day, setDay] = useState(originalDay);
  const [weight, setWeight] = useState(measurement.weightGrams?.toString() ?? "");
  const [arm, setArm] = useState(measurement.armLengthMm?.toString() ?? "");
  // Weigh-ins recorded with a left or right forearm are corrected side by side.
  const hasSides = measurement.leftForearmMm != null || measurement.rightForearmMm != null;
  const [left, setLeft] = useState(measurement.leftForearmMm?.toString() ?? "");
  const [right, setRight] = useState(measurement.rightForearmMm?.toString() ?? "");
  const [notes, setNotes] = useState(measurement.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const weightGrams = weight.trim() ? parseMeasurement(weight, MAX_WEIGHT_GRAMS) : null;
    const armLengthMm = arm.trim() ? parseMeasurement(arm, MAX_FOREARM_MM) : null;
    const leftForearmMm = left.trim() ? parseMeasurement(left, MAX_FOREARM_MM) : null;
    const rightForearmMm = right.trim() ? parseMeasurement(right, MAX_FOREARM_MM) : null;
    if (
      (weight.trim() && weightGrams == null) ||
      (hasSides
        ? (left.trim() && leftForearmMm == null) || (right.trim() && rightForearmMm == null)
        : arm.trim() && armLengthMm == null)
    ) {
      setError("Numbers only, please.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/animals/${measurement.animalId}/growth/${measurement.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Keep the original time of day unless the day itself is corrected.
          ...(day !== originalDay && { date: `${day}T02:00:00Z` }),
          weightGrams,
          ...(hasSides ? { leftForearmMm, rightForearmMm } : { armLengthMm }),
          notes: notes.trim() || null,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          res.status === 403
            ? "You can only correct weigh-ins you recorded."
            : typeof body?.error === "string"
              ? body.error
              : "Could not save."
        );
      }
      onSaved(body);
      onClose();
    } catch (e) {
      setError(e instanceof TypeError ? "No connection. Please try again." : (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Correct this weigh-in</DialogTitle>
          <DialogDescription>The original numbers are kept in the audit log.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div>
            <Label htmlFor="edit-day">Day</Label>
            <Input
              id="edit-day"
              type="date"
              value={day}
              max={sydneyDate(new Date())}
              onChange={(e) => e.target.value && setDay(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="edit-weight">Weight (g)</Label>
              <Input id="edit-weight" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
            {!hasSides && (
              <div>
                <Label htmlFor="edit-arm">Forearm (mm)</Label>
                <Input id="edit-arm" inputMode="decimal" value={arm} onChange={(e) => setArm(e.target.value)} />
              </div>
            )}
          </div>
          {hasSides && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="edit-left">Left forearm (mm)</Label>
                <Input id="edit-left" inputMode="decimal" value={left} onChange={(e) => setLeft(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="edit-right">Right forearm (mm)</Label>
                <Input id="edit-right" inputMode="decimal" value={right} onChange={(e) => setRight(e.target.value)} />
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="edit-notes">Notes</Label>
            <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving..." : "Save correction"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
