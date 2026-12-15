import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  GOULDS_ADULT_FOREARM_MM,
  GOULDS_DEECA_SOURCE,
  GOULDS_WATTLED_BAT_STAGES,
  GOULDS_WOMBAROO_SOURCE,
  stageForAge,
} from "@/lib/goulds-wattled-bat-chart";

/** Table 7.9 with Wombaroo's notes alongside. Highlights the row for ageDays, if given. */
export function GouldsWattledBatStages({ ageDays = null }: { ageDays?: number | null }) {
  const current = stageForAge(ageDays);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Developmental stages: Gould&apos;s wattled bat</CardTitle>
        <CardDescription>
          {current
            ? `Day ${ageDays} today. The highlighted row is the stage it has reached.`
            : "Age, size, milk and care from birth to weaning."}{" "}
          A guide only: size and growth vary between bats.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          Adults have forearms of {GOULDS_ADULT_FOREARM_MM.min}–{GOULDS_ADULT_FOREARM_MM.max} mm, so a bat of{" "}
          {GOULDS_ADULT_FOREARM_MM.min} mm or more may be an adult. Check the finger joints for bands of cartilage before
          ageing it from this chart.
        </p>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Age (days)</TableHead>
                <TableHead className="text-right">Forearm (mm)</TableHead>
                <TableHead className="text-right">Weight (g)</TableHead>
                <TableHead className="text-right">Milk (mL/day)</TableHead>
                <TableHead className="min-w-[260px]">DEECA notes</TableHead>
                <TableHead className="min-w-[160px]">Wombaroo notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {GOULDS_WATTLED_BAT_STAGES.map((s) => (
                <TableRow
                  key={s.ageDays}
                  aria-current={s === current ? "true" : undefined}
                  className={s === current ? "bg-primary/10 font-medium" : undefined}
                >
                  <TableCell>{s.ageDays}</TableCell>
                  <TableCell className="text-right">{s.armLengthMm.toFixed(1)}</TableCell>
                  <TableCell className="text-right">{s.weightGrams.toFixed(1)}</TableCell>
                  <TableCell className="text-right">{s.milkMlPerDay.toFixed(1)}</TableCell>
                  <TableCell>{s.deecaNotes ?? "—"}</TableCell>
                  <TableCell>{s.wombarooNotes ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">
          Milk is the total for the day. Wombaroo&apos;s volumes are for its Bat Milk Replacer. Do not overfeed: microbat
          pups don&apos;t stop when full, and bloat is a common cause of death. Sources: {GOULDS_DEECA_SOURCE};{" "}
          {GOULDS_WOMBAROO_SOURCE}. Both give the same ages, sizes and milk volumes.
        </p>
      </CardContent>
    </Card>
  );
}
