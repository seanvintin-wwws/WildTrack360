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
  AGE_MEASUREMENT_LABELS,
  WOMBAROO_MARSUPIAL_CHARTS,
  ageMeasurementsFor,
  estimateAgeFromMeasurement,
  typicalWeightForAge,
  wombarooRowForAge,
  wombarooRowForWeight,
  type AgeMeasurement,
  type WombarooChartRow,
} from "@/lib/wombaroo-marsupial-charts";
import { calculateFeedPlan, getBiolacFormula } from "@/lib/biolac-feeding";

const UNDERWEIGHT_GUIDE =
  "https://wombaroo.com.au/wp-content/uploads/2026/11/caring-underweight-malnourished-marsupial-joeys.pdf";

const MILK_OPTIONS = [
  { value: "wombaroo", label: "Wombaroo milk" },
  { value: "starter-100", label: "Biolac Starter 100" },
  { value: "starter-100-plus", label: "Biolac Starter 100 Plus" },
] as const;
type MilkChoice = (typeof MILK_OPTIONS)[number]["value"];

function milkText(row: WombarooChartRow): string {
  if (row.stage === "transition") return `Changing milks: ${row.note}`;
  if (row.stage === "weaning") return "Weaning: milk depends on how much solid food the joey eats";
  return row.milk ?? "";
}

function toNumber(v: string): number {
  return v.trim() === "" ? NaN : Number(v);
}

export function MarsupialCalculator() {
  const [speciesId, setSpeciesId] = useState<string>(WOMBAROO_MARSUPIAL_CHARTS[0].id);
  const [milk, setMilk] = useState<MilkChoice>("wombaroo");
  const [weight, setWeight] = useState("");
  const [age, setAge] = useState("");
  const [measureField, setMeasureField] = useState<AgeMeasurement | "">("");
  const [measureMm, setMeasureMm] = useState("");

  const chart = WOMBAROO_MARSUPIAL_CHARTS.find((c) => c.id === speciesId)!;
  const fields = ageMeasurementsFor(chart);
  const field: AgeMeasurement = measureField && fields.includes(measureField) ? measureField : fields[0];
  const weightNum = toNumber(weight);
  const ageNum = toNumber(age);

  const estimate = useMemo(
    () => (Number.isFinite(ageNum) ? null : estimateAgeFromMeasurement(chart, field, toNumber(measureMm))),
    [ageNum, chart, field, measureMm]
  );
  const ageDays: number | null = Number.isFinite(ageNum)
    ? ageNum
    : estimate?.kind === "estimate"
      ? estimate.ageDays
      : null;

  const stage = ageDays != null ? wombarooRowForAge(chart, ageDays) : null;
  const byWeight = Number.isFinite(weightNum) ? wombarooRowForWeight(chart, weightNum) : null;
  const typical = ageDays != null ? typicalWeightForAge(chart, ageDays) : null;
  const lighterThanTypical =
    typical?.weightGrams != null && Number.isFinite(weightNum) && weightNum < typical.weightGrams;

  const biolacFormula = milk === "wombaroo" ? undefined : getBiolacFormula(milk);
  const biolac = biolacFormula && Number.isFinite(weightNum) ? calculateFeedPlan(biolacFormula, weightNum) : null;

  const switchSpecies = (id: string) => {
    setSpeciesId(id);
    setMeasureField("");
    setMeasureMm("");
  };

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-4">
      <Link href="/tools" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to tools
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Joey Feed Calculator</CardTitle>
          <CardDescription>
            Pick the species and the milk you use. Each milk uses its own maker&apos;s figures; they are never mixed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Species</Label>
              <Select value={speciesId} onValueChange={switchSpecies}>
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
              <Label htmlFor="joey-weight">Weight today (g)</Label>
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
          </div>

          {milk === "wombaroo" && (
            <div className="grid gap-4 rounded-md border p-3 sm:grid-cols-3">
              <p className="text-sm text-muted-foreground sm:col-span-3">
                Wombaroo chooses the milk by the joey&apos;s <b>age</b>, not its weight. Enter the age, or measure the joey
                and the app will work out the age from Wombaroo&apos;s chart.
              </p>
              <div className="space-y-2">
                <Label htmlFor="joey-age">Age (days), if known</Label>
                <Input
                  id="joey-age"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Or measure</Label>
                <Select
                  value={field}
                  onValueChange={(v) => setMeasureField(v as AgeMeasurement)}
                  disabled={Number.isFinite(ageNum)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fields.map((f) => (
                      <SelectItem key={f} value={f}>
                        {AGE_MEASUREMENT_LABELS[f]}
                        {f === "headMm" ? " (most accurate)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="joey-measure">{AGE_MEASUREMENT_LABELS[field]} (mm)</Label>
                <Input
                  id="joey-measure"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={measureMm}
                  onChange={(e) => setMeasureMm(e.target.value)}
                  disabled={Number.isFinite(ageNum)}
                />
              </div>
              {estimate && (
                <p className="text-sm sm:col-span-3">
                  {estimate.kind === "estimate" &&
                    `About ${estimate.ageDays} days old by ${AGE_MEASUREMENT_LABELS[field].toLowerCase()} on Wombaroo's chart.`}
                  {estimate.kind === "below-chart" &&
                    `Smaller than the chart's first row (${estimate.firstMm} mm at day ${estimate.firstAgeDays}). Wombaroo's chart can't age this joey; ask your vet or species coordinator.`}
                  {estimate.kind === "above-chart" &&
                    `Larger than the chart's last measured row (${estimate.lastMm} mm at day ${estimate.lastAgeDays}). Try another measurement, or enter the age if known.`}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {milk === "wombaroo" && (stage || byWeight) && (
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
            <div className="grid gap-3 sm:grid-cols-2">
              <Tile
                label="Milk (by age)"
                value={
                  !stage
                    ? "Enter age or a measurement"
                    : stage.kind === "below-chart"
                      ? "Younger than the chart"
                      : milkText(stage.row)
                }
                sub={
                  stage?.kind === "row"
                    ? `Chart row: day ${stage.row.ageDays}`
                    : stage?.kind === "below-chart"
                      ? `Chart starts at day ${stage.firstRow.ageDays}. Ask your vet or species coordinator.`
                      : ""
                }
              />
              <Tile label="Total milk per day (by weight)" value={dailyValue(stage, byWeight)} sub={dailySub(stage, byWeight)} />
            </div>

            {stage?.kind === "row" && stage.row.note && stage.row.stage !== "transition" && (
              <p>
                Wombaroo note at day {stage.row.ageDays}: {stage.row.note}
              </p>
            )}
            {stage?.kind === "row" && stage.nextRow && (
              <p className="text-muted-foreground">
                Next row: day {stage.nextRow.ageDays}, {milkText(stage.nextRow)}.
              </p>
            )}

            {typical && Number.isFinite(weightNum) && (
              <p className={lighterThanTypical ? "font-medium text-amber-800" : "text-muted-foreground"}>
                Wombaroo&apos;s typical weight at day {typical.ageDays}: {typical.weightGrams} g. This joey: {weightNum} g.
              </p>
            )}
            {lighterThanTypical && (
              <Alert className="border-amber-200 bg-amber-50">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                <AlertDescription className="text-sm text-amber-900">
                  Lighter than typical for its age. Wombaroo&apos;s{" "}
                  <a href={UNDERWEIGHT_GUIDE} target="_blank" rel="noreferrer" className="underline">
                    underweight joey guide
                  </a>{" "}
                  says to keep the milk stage by age (not weight), base the amount on actual weight, rehydrate first if
                  needed, and once the joey is settled the daily amount may be raised gradually by up to 20%. Plan any
                  increase with your vet or an experienced carer.
                </AlertDescription>
              </Alert>
            )}

            <p className="text-muted-foreground">
              Only rows Wombaroo printed are shown; nothing is estimated between rows except the age from a measurement.
              Wombaroo&apos;s chart doesn&apos;t give feeds per day; see their feeding guide.
            </p>
            {chart.chartNote && <p className="text-muted-foreground">{chart.chartNote}</p>}
          </CardContent>
        </Card>
      )}

      {biolacFormula && biolac && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{biolacFormula.name}</CardTitle>
            <CardDescription>
              Biolac&apos;s published rate: {biolacFormula.percentBodyWeightMin}% of body weight per day,{" "}
              {biolacFormula.feedsPerDayMax} feeds ({biolacFormula.source})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid gap-3 sm:grid-cols-3">
              <Tile
                label="Total milk per day"
                value={`${biolac.dailyVolumeMaxMl} mL`}
                sub={`${biolac.bodyWeightGrams} g × ${biolacFormula.percentBodyWeightMax}%`}
              />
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

type Stage = ReturnType<typeof wombarooRowForAge>;
type ByWeight = ReturnType<typeof wombarooRowForWeight>;

function dailyValue(stage: Stage, byWeight: ByWeight): string {
  if (stage?.kind === "row" && stage.row.stage === "weaning") {
    return stage.row.feedMlPerDay != null ? `${stage.row.feedMlPerDay} mL` : "No milk figure";
  }
  if (!byWeight) return "Enter weight";
  if (byWeight.kind !== "row") return "No figure";
  return byWeight.row.feedMlPerDay != null ? `${byWeight.row.feedMlPerDay} mL` : "Not printed";
}

function dailySub(stage: Stage, byWeight: ByWeight): string {
  if (stage?.kind === "row" && stage.row.stage === "weaning") {
    return `Weaning row, day ${stage.row.ageDays}: goes by age and solids eaten`;
  }
  if (!byWeight) return "Prepared Wombaroo milk, split across the day's feeds";
  if (byWeight.kind === "below-chart")
    return `Lighter than the chart's first row (${byWeight.firstRow.weightGrams} g). Ask your vet or species coordinator.`;
  if (byWeight.kind === "past-measured")
    return `Heavier than the chart's last measured row (${byWeight.lastMeasured.weightGrams} g). Check the age; Wombaroo gives no milk figure above this weight.`;
  return `Chart row for ${byWeight.row.weightGrams} g · split across the day's feeds`;
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}
