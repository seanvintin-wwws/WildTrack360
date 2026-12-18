"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { GrowthMeasurementForm } from "./growth-measurement-form";
import { GrowthChart } from "./growth-chart";
import { GrowthHistoryTable } from "./growth-history-table";
import { BirthDateEstimator } from "./birth-date-estimator";
import type { GrowthReferencePoint } from "@/lib/growth-utils";
import type { GrowthMeasurement } from "@prisma/client";
import type { Animal } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GrowthChartMetric } from "./growth-chart";
import { PINSON_CHART_SOURCE, pinsonAgesSpecies, pinsonReference } from "@/lib/pinson-ghff-chart";
import { wombarooChartFor } from "@/lib/wombaroo-charts";
import { wombarooMarsupialChartFor, type WombarooChartRow } from "@/lib/wombaroo-marsupial-charts";

/** Measurements Wombaroo prints for marsupials, in the order its charts use. */
const MARSUPIAL_METRICS: { metric: GrowthChartMetric; rowField: keyof WombarooChartRow; label: string }[] = [
  { metric: "tailLengthMm", rowField: "tailMm", label: "Tail" },
  { metric: "footLengthMm", rowField: "footMm", label: "Foot" },
  { metric: "headLengthMm", rowField: "headMm", label: "Head" },
  { metric: "legLengthMm", rowField: "legMm", label: "Leg" },
];
import { isGouldsWattledBat } from "@/lib/goulds-wattled-bat-chart";
import { type ReferenceRow, referenceForSex } from "@/lib/growth-comparison";
import { GouldsWattledBatStages } from "./goulds-wattled-bat-stages";
import { differenceInDays } from "date-fns";

/** Chart to compare against. Pinson covers Grey-headed only; Wombaroo also Gould's Wattled Bat. */
type CompareAgainst = "pinson" | "wombaroo" | "deeca";
const CURVE_NAME: Record<CompareAgainst, string> = {
  pinson: "Pinson chart",
  wombaroo: "Wombaroo chart",
  deeca: "DEECA",
};

interface GrowthTabProps {
  animal: Animal;
  initialMeasurements: GrowthMeasurement[];
  speciesSubtype?: string | null;
  onAnimalUpdate?: (updated: Animal) => void;
}

export function GrowthTab({
  animal,
  initialMeasurements,
  speciesSubtype,
  onAnimalUpdate,
}: GrowthTabProps) {
  const [measurements, setMeasurements] =
    useState<GrowthMeasurement[]>(initialMeasurements);
  const [referenceData, setReferenceData] = useState<GrowthReferencePoint[]>([]);
  const [hasReferenceData, setHasReferenceData] = useState(false);
  const { toast } = useToast();
  // Default to Pinson for Grey-headed (the shelter feeds goat's milk on
  // Pinson's chart); every other species uses its stored (DEECA) reference.
  const pinsonApplies = pinsonAgesSpecies(animal.species);
  const wombaroo = useMemo(() => wombarooChartFor(animal.species), [animal.species]);
  // Marsupials with a Wombaroo chart start on it; bats keep their existing default.
  const marsupialChart = useMemo(() => wombarooMarsupialChartFor(animal.species), [animal.species]);
  const [compareAgainst, setCompareAgainst] = useState<CompareAgainst>(marsupialChart ? "wombaroo" : "pinson");
  const [metric, setMetric] = useState<GrowthChartMetric>("weightGrams");
  const effective: CompareAgainst =
    (compareAgainst === "pinson" && !pinsonApplies) || (compareAgainst === "wombaroo" && !wombaroo)
      ? "deeca"
      : compareAgainst;

  const deecaSource = useMemo(() => {
    const sources = new Set(
      referenceData
        .map((r) => (r as GrowthReferencePoint & { reference?: string | null }).reference)
        .filter(Boolean)
    );
    return sources.size > 0 ? Array.from(sources).join("; ") : null;
  }, [referenceData]);

  const chartReference = useMemo<GrowthReferencePoint[]>(
    () =>
      effective === "pinson"
        ? pinsonReference()
        : effective === "wombaroo"
          ? wombaroo!.reference
          : referenceData,
    [effective, referenceData, wombaroo]
  );
  const chartSource =
    effective === "pinson"
      ? PINSON_CHART_SOURCE
      : effective === "wombaroo"
        ? wombaroo!.source
        : deecaSource;

  // Fetch reference data for this species
  useEffect(() => {
    async function fetchReferenceData() {
      if (!animal.species) return;
      try {
        // Fetch both sexes: an animal of unknown sex still needs a curve.
        const res = await fetch(
          `/api/growth-references?speciesName=${encodeURIComponent(animal.species.trim().replace(/[‘’]/g, "'"))}`
        );
        if (res.ok) {
          const data = referenceForSex((await res.json()) as ReferenceRow[], animal.sex ?? null);
          setReferenceData(data);
          setHasReferenceData(data.length > 0);
        }
      } catch {
        // Silently fail - reference data is optional
      }
    }
    fetchReferenceData();
  }, [animal.species, animal.sex]);

  const refreshMeasurements = useCallback(async () => {
    try {
      const res = await fetch(`/api/animals/${animal.id}/growth`);
      if (res.ok) {
        const data = await res.json();
        setMeasurements(data);
      }
    } catch {
      // Silent fail
    }
  }, [animal.id]);

  const handleDelete = useCallback(
    async (measurementId: string) => {
      try {
        const res = await fetch(
          `/api/animals/${animal.id}/growth/${measurementId}`,
          { method: "DELETE" }
        );
        if (!res.ok) throw new Error();
        setMeasurements((prev) => prev.filter((m) => m.id !== measurementId));
        toast({ title: "Deleted", description: "Measurement removed." });
      } catch {
        toast({
          title: "Error",
          description: "Failed to delete measurement.",
          variant: "destructive",
        });
      }
    },
    [animal.id, toast]
  );

  const dateOfBirth = animal.dateOfBirth ? new Date(animal.dateOfBirth) : null;

  return (
    <div className="space-y-6">
      {/* Birth date estimator - shown when DOB is unknown and species has reference data */}
      {!dateOfBirth && hasReferenceData && (
        <BirthDateEstimator
          animal={animal}
          referenceData={referenceData}
          onBirthDateSet={onAnimalUpdate}
        />
      )}

      {/* Growth chart */}
      <GrowthChart
        measurements={measurements}
        referenceData={chartReference}
        dateOfBirth={dateOfBirth}
        metric={metric}
        curveName={CURVE_NAME[effective]}
        referenceSource={chartSource}
        controls={
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={metric} onValueChange={(v) => setMetric(v as GrowthChartMetric)}>
              <TabsList>
                <TabsTrigger value="weightGrams">Weight</TabsTrigger>
                {marsupialChart ? (
                  MARSUPIAL_METRICS.filter((m) => marsupialChart.rows.some((r) => r[m.rowField] != null)).map((m) => (
                    <TabsTrigger key={m.metric} value={m.metric}>
                      {m.label}
                    </TabsTrigger>
                  ))
                ) : (
                  <TabsTrigger value="armLengthMm">Forearm</TabsTrigger>
                )}
              </TabsList>
            </Tabs>
            {wombaroo && (
              <Tabs value={effective} onValueChange={(v) => setCompareAgainst(v as CompareAgainst)}>
                <TabsList>
                  {pinsonApplies && <TabsTrigger value="pinson">Pinson</TabsTrigger>}
                  <TabsTrigger value="wombaroo">Wombaroo</TabsTrigger>
                  <TabsTrigger value="deeca">DEECA</TabsTrigger>
                </TabsList>
              </Tabs>
            )}
          </div>
        }
      />

      {isGouldsWattledBat(animal.species) && (
        <GouldsWattledBatStages
          ageDays={
            dateOfBirth && animal.status === "IN_CARE" ? differenceInDays(new Date(), dateOfBirth) : null
          }
        />
      )}

      {/* Growth history table */}
      <GrowthHistoryTable
        measurements={measurements}
        referenceData={chartReference}
        wfaAgainst={CURVE_NAME[effective]}
        dateOfBirth={dateOfBirth}
        onDelete={handleDelete}
        onEdited={(updated) =>
          setMeasurements((prev) =>
            prev
              .map((m) => (m.id === updated.id ? updated : m))
              .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
          )
        }
      />

      {/* Add measurement form */}
      <GrowthMeasurementForm
        animalId={animal.id}
        speciesSubtype={speciesSubtype}
        onMeasurementAdd={refreshMeasurements}
      />
    </div>
  );
}
