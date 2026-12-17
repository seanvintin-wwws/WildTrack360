"use client";

import { useMemo, useState } from "react";
import { format, differenceInDays } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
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
import { EditMeasurementDialog } from "./edit-measurement-dialog";
import { forearmSidesLabel } from "@/lib/forearm";
import {
  type GrowthReferencePoint,
  interpolateWithinRange,
  getWFAStatus,
  gramsPerDaySincePrevious,
  roundWeightDifference,
} from "@/lib/growth-utils";
import type { GrowthMeasurement } from "@prisma/client";

interface GrowthHistoryTableProps {
  measurements: GrowthMeasurement[];
  referenceData: GrowthReferencePoint[];
  dateOfBirth: Date | null;
  onDelete: (measurementId: string) => void;
  onEdited: (updated: GrowthMeasurement) => void;
  /** Which chart WFA is measured against, shown in the column header. */
  wfaAgainst?: string;
}

const wfaColors = {
  normal: "text-green-700 dark:text-green-400",
  warning: "text-amber-700 dark:text-amber-400",
  danger: "text-red-700 dark:text-red-400",
};

export function GrowthHistoryTable({
  measurements,
  referenceData,
  dateOfBirth,
  onDelete,
  onEdited,
  wfaAgainst,
}: GrowthHistoryTableProps) {
  const [deleting, setDeleting] = useState<GrowthMeasurement | null>(null);
  const [editing, setEditing] = useState<GrowthMeasurement | null>(null);
  const rows = useMemo(() => {
    const gpdById = gramsPerDaySincePrevious(measurements);
    return measurements.map((m) => {
      const dob = dateOfBirth ? new Date(dateOfBirth) : null;
      const ageDays = dob ? differenceInDays(new Date(m.date), dob) : null;
      const predicted =
        ageDays != null ? interpolateWithinRange(referenceData, "weightGrams", ageDays) : null;
      const wfa =
        m.weightGrams != null && predicted != null
          ? roundWeightDifference(m.weightGrams - predicted, predicted)
          : null;
      const wfaStatus =
        m.weightGrams != null && predicted != null
          ? getWFAStatus(m.weightGrams - predicted, predicted)
          : "normal";

      return { ...m, ageDays, predicted, wfa, wfaStatus, gpd: gpdById.get(m.id) ?? null };
    });
  }, [measurements, referenceData, dateOfBirth]);

  if (measurements.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">
        No growth measurements recorded yet.
      </p>
    );
  }

  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Age</TableHead>
            <TableHead className="text-right">Weight (g)</TableHead>
            <TableHead className="text-right">
              WFA
              {wfaAgainst && (
                <span className="block text-[10px] font-normal text-muted-foreground">vs {wfaAgainst}</span>
              )}
            </TableHead>
            <TableHead className="text-right" title="Grams per day gained since the previous weigh-in">
              GPD
            </TableHead>
            <TableHead className="text-right">Foot (mm)</TableHead>
            <TableHead className="text-right">Arm (mm)</TableHead>
            <TableHead>Notes</TableHead>
            <TableHead className="w-20"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="whitespace-nowrap">
                {format(new Date(row.date), "dd MMM yyyy")}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {row.ageDays != null ? `${row.ageDays}d` : "—"}
              </TableCell>
              <TableCell className="text-right">
                {row.weightGrams != null ? (row.weightGrams < 50 ? Math.round(row.weightGrams * 100) / 100 : Math.round(row.weightGrams)) : "—"}
              </TableCell>
              <TableCell className={`text-right font-medium ${wfaColors[row.wfaStatus as keyof typeof wfaColors]}`}>
                {row.wfa != null
                  ? `${row.wfa > 0 ? "+" : ""}${row.wfa}g`
                  : "—"}
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
                {row.gpd != null ? `${row.gpd > 0 ? "+" : ""}${row.gpd}g/d` : "—"}
              </TableCell>
              <TableCell className="text-right">
                {row.footLengthMm ?? "—"}
              </TableCell>
              <TableCell className="text-right">
                {row.armLengthMm ?? "—"}
                {forearmSidesLabel(row) && (
                  <span className="block whitespace-nowrap text-xs text-muted-foreground">
                    {forearmSidesLabel(row)}
                  </span>
                )}
              </TableCell>
              <TableCell className="max-w-[200px] truncate">
                {row.notes || "—"}
              </TableCell>
              <TableCell>
                <div className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    aria-label={`Correct weigh-in from ${format(new Date(row.date), "dd MMM yyyy")}`}
                    onClick={() => setEditing(measurements.find((m) => m.id === row.id) ?? null)}
                  >
                    <Pencil className="h-4 w-4 text-muted-foreground" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    aria-label={`Delete weigh-in from ${format(new Date(row.date), "dd MMM yyyy")}`}
                    onClick={() => setDeleting(measurements.find((m) => m.id === row.id) ?? null)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {editing && (
        <EditMeasurementDialog
          key={editing.id}
          measurement={editing}
          onClose={() => setEditing(null)}
          onSaved={onEdited}
        />
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this weigh-in?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting &&
                [
                  format(new Date(deleting.date), "dd MMM yyyy"),
                  deleting.weightGrams != null ? `${deleting.weightGrams} g` : null,
                  deleting.armLengthMm != null ? `forearm ${deleting.armLengthMm} mm` : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              . This cannot be undone. If only a number is wrong, correct it with the pencil instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleting && onDelete(deleting.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
