"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import {
  WOMBAROO_MARSUPIAL_CHARTS,
  wombarooRowForWeight,
  type WombarooChartRow,
} from "@/lib/wombaroo-marsupial-charts";
import { calculateFeedPlan, getBiolacFormula } from "@/lib/biolac-feeding";

const MILK_OPTIONS = [
  { value: "wombaroo", label: "Wombaroo milk (Wombaroo's chart)" },
  { value: "starter-100", label: "Biolac Starter 100" },
  { value: "starter-100-plus", label: "Biolac Starter 100 Plus" },
] as const;
type MilkChoice = (typeof MILK_OPTIONS)[number]["value"];

function rowMilk(row: WombarooChartRow): string {
  if (row.stage === "transition") return `Changing milks: ${row.note}`;
  if (row.stage === "weaning") return "Weaning";
  return row.milk ?? "";
}

export function MarsupialCalculator() {
  const [speciesId, setSpeciesId] = useState<string>(WOMBAROO_MARSUPIAL_CHARTS[0].id);
  const [milk, setMilk] = useState<MilkChoice>("wombaroo");
  const [weight, setWeight] = useState<string>("");

  const chart = WOMBAROO_MARSUPIAL_CHARTS.find((c) => c.id === speciesId)!;
  const weightNum = weight === "" ? NaN : Number(weight);

  const wombaroo = useMemo(
    () => (milk === "wombaroo" && Number.isFinite(weightNum) ? wombarooRowForWeight(chart, weightNum) : null),
    [chart, milk, weightNum]
  );
  const biolacFormula = milk === "wombaroo" ? undefined : getBiolacFormula(milk);
  const biolac = useMemo(
    () => (biolacFormula && Number.isFinite(weightNum) ? calculateFeedPlan(biolacFormula, weightNum) : null),
    [biolacFormula, weightNum]
  );

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-4">
      <Link href="/tools" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to tools
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Joey Feed Calculator</CardTitle>
          <CardDescription>
            Pick the species and the milk you are using, then enter the joey&apos;s weight. Each milk uses its own
            maker&apos;s figures. They are never mixed.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Species</Label>
            <Select value={speciesId} onValueChange={setSpeciesId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WOMBAROO_MARSUPIAL_CHARTS.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Milk</Label>
            <Select value={milk} onValueChange={(v) => setMilk(v as MilkChoice)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MILK_OPTIONS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="joey-weight">Weight (g)</Label>
            <Input
              id="joey-weight"
              type="number"
              inputMode="decimal"
              min={0}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="e.g. 250"
            />
          </div>
        </CardContent>
      </Card>

      {milk === "wombaroo" && wombaroo && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Wombaroo&apos;s chart</CardTitle>
            <CardDescription>
              {chart.name} ·{" "}
              <a href={chart.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                {chart.source}
              </a>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {wombaroo.kind === "below-chart" && (
              <p>
                {weightNum} g is lighter than the first row on Wombaroo&apos;s chart ({wombaroo.firstRow.weightGrams} g at
                day {wombaroo.firstRow.ageDays}). Wombaroo gives no figure this small. Ask your vet or species
                coordinator.
              </p>
            )}
            {wombaroo.kind === "row" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Tile
                    label="Total milk per day"
                    value={wombaroo.row.feedMlPerDay != null ? `${wombaroo.row.feedMlPerDay} mL` : "Not printed"}
                    sub="Prepared Wombaroo milk, split across the day's feeds"
                  />
                  <Tile label="Milk" value={rowMilk(wombaroo.row)} sub={`Chart row: ${wombaroo.row.weightGrams} g, day ${wombaroo.row.ageDays}`} />
                </div>
                {wombaroo.row.note && wombaroo.row.stage !== "transition" && <p>Wombaroo note: {wombaroo.row.note}</p>}
                {wombaroo.nextRow && (
                  <p className="text-muted-foreground">
                    Next row: {wombaroo.nextRow.weightGrams} g (day {wombaroo.nextRow.ageDays}) →{" "}
                    {wombaroo.nextRow.feedMlPerDay} mL/day, {rowMilk(wombaroo.nextRow)}.
                  </p>
                )}
                <p className="text-muted-foreground">
                  This is the row Wombaroo printed at or below this weight. Nothing is estimated between rows.
                  Wombaroo&apos;s chart doesn&apos;t give feeds per day; see their feeding guide.
                </p>
              </>
            )}
            {wombaroo.kind === "past-measured" && (
              <>
                <p>
                  {weightNum} g is heavier than the last measured row ({wombaroo.lastMeasured.weightGrams} g at day{" "}
                  {wombaroo.lastMeasured.ageDays}). From here Wombaroo goes by age, and milk depends on how much solid
                  food the joey eats:
                </p>
                <ul className="list-disc pl-5">
                  {wombaroo.weaningRows.map((r) => (
                    <li key={r.ageDays}>
                      Day {r.ageDays}: {r.feedMlPerDay != null ? `${r.feedMlPerDay} mL/day` : "no milk figure"}
                      {r.note ? ` (${r.note})` : ""}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {chart.chartNote && <p className="text-muted-foreground">{chart.chartNote}</p>}
          </CardContent>
        </Card>
      )}

      {biolacFormula && biolac && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{biolacFormula.name}</CardTitle>
            <CardDescription>
              Biolac&apos;s published rate: {biolacFormula.percentBodyWeightMin}% of body weight per day, {biolacFormula.feedsPerDayMax} feeds ({biolacFormula.source})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid gap-3 sm:grid-cols-3">
              <Tile label="Total milk per day" value={`${biolac.dailyVolumeMaxMl} mL`} sub={`${biolac.bodyWeightGrams} g × ${biolacFormula.percentBodyWeightMax}%`} />
              <Tile label="Feeds per day" value={`${biolac.feedsPerDay}`} sub="As published by Biolac" />
              <Tile label="Per feed" value={`${biolac.perFeedMaxMl} mL`} sub="Daily total ÷ feeds" />
            </div>
            <p>
              <span className="font-medium">Biolac says it suits:</span> {biolacFormula.suitableFor}
            </p>
            <p className="text-muted-foreground">
              Older joeys move on to Biolac&apos;s later-stage milks, which this calculator doesn&apos;t have figures for.
            </p>
            {biolacFormula.notes?.map((n) => (
              <p key={n} className="text-muted-foreground">
                {n}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      <Alert className="border-blue-200 bg-blue-50">
        <AlertTriangle className="h-4 w-4 text-blue-700" />
        <AlertDescription className="text-sm text-blue-900">
          A starting guide only. Watch weight gain, appetite and droppings, and check with your vet or species
          coordinator for any joey that is unwell or off the chart.
        </AlertDescription>
      </Alert>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}
