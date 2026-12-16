'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AnimalDot } from '@/components/animal-dot';
import { LayoutToggle, useLayoutView } from '@/components/layout-toggle';
import { SpeechButton, speak } from '@/components/speech-button';
import { cn } from '@/lib/utils';
import { sydneyDate } from '@/lib/feed-alerts';
import {
  MAX_FOREARM_MM,
  MAX_WEIGHT_GRAMS,
  OVERDUE_DAYS,
  agoWords,
  calendarDaysBetween,
  checkWeighIn,
  latestWith,
  parseMeasurement,
  parseSpokenWeighIns,
  readBackText,
  type SpokenMode,
} from '@/lib/weigh-in';
import type { WeighInAnimal } from '@/lib/weigh-in-server';

type Boxes = Record<string, { weight: string; arm: string }>;
const EMPTY = { weight: '', arm: '' };

/** Now for today; midday for an earlier day, so it stays on that day everywhere. */
function timestampFor(day: string): string {
  const now = new Date();
  return day === sydneyDate(now) ? now.toISOString() : new Date(`${day}T02:00:00Z`).toISOString();
}

const SPOKEN_EXAMPLE: Record<SpokenMode, [string, string]> = {
  both: ['190, forearm 112', '204, forearm 115'],
  arm: ['112', '115'],
  weight: ['190', '204'],
};

/** On a computer, list rows put the label beside a slimmer box. */
const FIELD_IN_LIST = 'lg:mt-0 lg:h-11 lg:!text-xl';

export default function WeighInClient({
  animals,
  draftKey,
}: {
  animals: WeighInAnimal[];
  draftKey: string;
}) {
  const [view, setView] = useLayoutView('weigh-in-view');
  const router = useRouter();
  // Not remembered on purpose: a left-over choice would put weights in the wrong box.
  const [mode, setMode] = useState<SpokenMode>('both');
  const [boxes, setBoxes] = useState<Boxes>({});
  const [day, setDay] = useState('');
  const [today, setToday] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string[] | null>(null);

  // Pick up anything typed but not saved earlier today (closed tab, flat battery).
  useEffect(() => {
    const t = sydneyDate(new Date());
    setToday(t);
    setDay(t);
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
      if (draft?.savedOn === t && draft.boxes) setBoxes(draft.boxes);
    } catch {
      /* no draft */
    }
  }, [draftKey]);

  const update = (id: string, change: Partial<typeof EMPTY>) => {
    setDone(null);
    setBoxes((prev) => {
      const next = { ...prev, [id]: { ...(prev[id] ?? EMPTY), ...change } };
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ savedOn: sydneyDate(new Date()), boxes: next })
        );
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const rows = useMemo(() => {
    const at = day ? timestampFor(day) : new Date(0).toISOString();
    return animals.map((a) => {
      const box = boxes[a.id] ?? EMPTY;
      const weightGrams = parseMeasurement(box.weight, MAX_WEIGHT_GRAMS);
      const armLengthMm = parseMeasurement(box.arm, MAX_FOREARM_MM);
      return {
        animal: a,
        box,
        weightGrams,
        armLengthMm,
        badWeight: box.weight.trim() !== '' && weightGrams == null,
        badArm: box.arm.trim() !== '' && armLengthMm == null,
        warnings:
          weightGrams != null || armLengthMm != null
            ? checkWeighIn({ weightGrams, armLengthMm }, a.history, at)
            : [],
      };
    });
  }, [animals, boxes, day]);

  const filled = rows.filter((r) => r.weightGrams != null || r.armLengthMm != null);
  const bad = rows.filter((r) => r.badWeight || r.badArm);
  const warned = filled.filter((r) => r.warnings.length > 0);

  const useSpoken = (text: string) => {
    const { entries, problems: heard } = parseSpokenWeighIns(text, animals, mode);
    setProblems(heard);
    for (const e of entries) {
      update(e.id, {
        ...(e.weightGrams != null && { weight: String(e.weightGrams) }),
        ...(e.armLengthMm != null && { arm: String(e.armLengthMm) }),
      });
    }
    const nameOf = (id: string) => animals.find((a) => a.id === id)?.name ?? '';
    speak(
      entries.length > 0
        ? `${readBackText(entries.map((e) => ({ ...e, name: nameOf(e.id) })))}${heard.length ? '. Please check the notes on screen.' : ''}`
        : "Sorry, I didn't catch that."
    );
  };

  const save = async () => {
    setConfirming(false);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/weigh-ins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: timestampFor(day),
          entries: filled.map((r) => ({
            animalId: r.animal.id,
            weightGrams: r.weightGrams,
            armLengthMm: r.armLengthMm,
          })),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(typeof body?.error === 'string' ? body.error : 'Could not save.');
      }
      setDone(filled.map((r) => r.animal.name));
      // Clear only what was saved: another animal's unsaved numbers may be in the draft.
      const left = { ...boxes };
      for (const r of filled) delete left[r.animal.id];
      setBoxes(left);
      setProblems([]);
      try {
        localStorage.setItem(draftKey, JSON.stringify({ savedOn: today, boxes: left }));
      } catch {
        /* storage unavailable */
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      router.refresh();
    } catch (e) {
      const offline = e instanceof TypeError;
      setError(
        offline
          ? 'No connection. Nothing is lost: your numbers are still here. Try again when you have reception.'
          : `${(e as Error).message} Your numbers are still here.`
      );
    } finally {
      setSaving(false);
    }
  };

  // One animal on its own keeps the phone layout on every screen.
  const wide = animals.length > 1;
  const list = wide && view === 'list';
  const grid = wide && view === 'grid';

  return (
    <div className="mt-4 space-y-4 pb-28">
      {done && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border-2 border-primary bg-primary/10 p-4 text-lg"
        >
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
          <p>
            <strong>Saved.</strong> {done.join(', ')}.
          </p>
        </div>
      )}

      <div className="space-y-2">
        <div className={cn(wide && 'lg:max-w-2xl')}>
          <div
            role="group"
            aria-label="What are you measuring?"
            className="mb-2 grid grid-cols-3 gap-2"
          >
            {(
              [
                ['both', 'Both'],
                ['arm', 'Forearm only'],
                ['weight', 'Weight only'],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                aria-pressed={mode === value}
                className={cn(
                  'h-12 whitespace-normal px-2 text-base leading-tight',
                  mode === value && 'border-primary bg-primary/10 text-primary'
                )}
                onClick={() => setMode(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          <SpeechButton
            key={mode}
            label={
              mode === 'arm'
                ? 'Say the forearms'
                : mode === 'weight'
                  ? 'Say the weights'
                  : 'Say the weights and forearms'
            }
            onText={useSpoken}
          />
        </div>
        <p className="text-base text-muted-foreground">
          For example: “{animals[0].name} {SPOKEN_EXAMPLE[mode][0]}”
          {animals[1] ? `, then “${animals[1].name} ${SPOKEN_EXAMPLE[mode][1]}”.` : '.'}
        </p>
      </div>

      {problems.length > 0 && (
        <ul
          role="alert"
          className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-4 text-base text-amber-900"
        >
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="weigh-day" className="text-lg">
          Day
        </Label>
        <Input
          id="weigh-day"
          type="date"
          value={day}
          max={today}
          onChange={(e) => e.target.value && e.target.value <= today && setDay(e.target.value)}
          className="h-12 w-48 !text-lg"
        />
        {day !== today && <span className="text-base font-medium">Not today</span>}
        {wide && (
          <div className="ml-auto">
            <LayoutToggle view={view} onChange={setView} />
          </div>
        )}
      </div>

      <ul
        className={cn(
          'space-y-3',
          list && 'lg:space-y-2',
          grid &&
            'lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 xl:grid-cols-3 min-[1700px]:grid-cols-4'
        )}
      >
        {rows.map(({ animal, box, badWeight, badArm, warnings }) => {
          const lastWeight = latestWith(animal.history, 'weightGrams');
          const lastArm = latestWith(animal.history, 'armLengthMm');
          const days =
            lastWeight && today
              ? calendarDaysBetween(lastWeight.date, new Date().toISOString())
              : null;
          return (
            <li
              key={animal.id}
              className={cn(
                'rounded-lg border bg-card p-4',
                list && 'lg:flex lg:flex-wrap lg:items-center lg:gap-x-6 lg:py-2',
                warnings.length > 0 && 'border-2 border-amber-300'
              )}
            >
              <div className={cn('flex items-center gap-3', list && 'lg:w-52')}>
                <AnimalDot name={animal.name} />
                <h2 className="text-xl font-semibold">{animal.name}</h2>
              </div>
              <p
                className={cn(
                  'mt-1 text-base text-muted-foreground',
                  list && 'lg:mt-0 lg:w-72 lg:flex-1'
                )}
              >
                {lastWeight ? (
                  <>
                    Last: <strong className="text-foreground">{lastWeight.weightGrams} g</strong>
                    {lastArm && (
                      <>
                        , <strong className="text-foreground">{lastArm.armLengthMm} mm</strong>
                      </>
                    )}
                    {days != null && (
                      <span className={cn(days >= OVERDUE_DAYS && 'font-semibold text-amber-700')}>
                        {' '}
                        ({agoWords(days)})
                      </span>
                    )}
                  </>
                ) : (
                  'Not weighed yet'
                )}
              </p>
              <div
                className={cn(
                  'mt-3 grid grid-cols-2 gap-3',
                  list && 'lg:mt-0 lg:w-[34rem] lg:gap-6'
                )}
              >
                <div className={cn(list && 'lg:flex lg:items-center lg:gap-3')}>
                  <Label
                    htmlFor={`w-${animal.id}`}
                    className={cn('text-base', list && 'lg:shrink-0')}
                  >
                    Weight (g)
                  </Label>
                  <Input
                    id={`w-${animal.id}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={box.weight}
                    onChange={(e) => update(animal.id, { weight: e.target.value })}
                    aria-invalid={badWeight}
                    className={cn(
                      'mt-1 h-14 !text-2xl',
                      list && FIELD_IN_LIST,
                      badWeight && 'border-destructive'
                    )}
                  />
                </div>
                <div className={cn(list && 'lg:flex lg:items-center lg:gap-3')}>
                  <Label
                    htmlFor={`a-${animal.id}`}
                    className={cn('text-base', list && 'lg:shrink-0')}
                  >
                    Forearm (mm)
                  </Label>
                  <Input
                    id={`a-${animal.id}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={box.arm}
                    onChange={(e) => update(animal.id, { arm: e.target.value })}
                    aria-invalid={badArm}
                    className={cn(
                      'mt-1 h-14 !text-2xl',
                      list && FIELD_IN_LIST,
                      badArm && 'border-destructive'
                    )}
                  />
                </div>
              </div>
              {(badWeight || badArm) && (
                <p className="mt-2 text-base text-destructive">Numbers only, please.</p>
              )}
              {warnings.map((w) => (
                <p key={w} className="mt-2 flex gap-2 text-base text-amber-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  {w}
                </p>
              ))}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-20 z-30 space-y-2 rounded-lg border bg-card p-3 shadow-lg xl:bottom-4">
        {error && (
          <p role="alert" className="text-base font-medium text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          {filled.length > 0 && (
            <Button
              type="button"
              variant="outline"
              className="h-14 shrink-0 px-4"
              aria-label="Read the numbers back"
              onClick={() =>
                speak(readBackText(filled.map((r) => ({ ...r, name: r.animal.name }))))
              }
            >
              <Volume2 className="!h-6 !w-6" />
            </Button>
          )}
          <Button
            type="button"
            className="h-14 flex-1 text-lg"
            disabled={saving || filled.length === 0 || bad.length > 0}
            onClick={() => (warned.length > 0 ? setConfirming(true) : save())}
          >
            {saving
              ? 'Saving…'
              : bad.length > 0
                ? `Fix the number for ${bad[0].animal.name}`
                : filled.length === 0
                  ? 'Enter a weight or forearm to save'
                  : `Save ${filled.length} ${filled.length === 1 ? 'animal' : 'animals'}`}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl">Are these right?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="max-h-[50vh] space-y-3 overflow-y-auto text-left text-base text-foreground">
                {warned.map((r) => (
                  <div key={r.animal.id}>
                    <p className="font-semibold text-foreground">
                      {r.animal.name}:{' '}
                      {[
                        r.weightGrams != null && `${r.weightGrams} g`,
                        r.armLengthMm != null && `${r.armLengthMm} mm`,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    {r.warnings.map((w) => (
                      <p key={w} className="text-foreground">
                        {w}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2">
            <AlertDialogCancel className="h-12 text-base">Go back and check</AlertDialogCancel>
            <AlertDialogAction className="h-12 text-base" onClick={save}>
              Yes, save them
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <p className="text-center text-base">
        <Link href="/my-animals" className="underline">
          Back to my animals
        </Link>
      </p>
    </div>
  );
}
