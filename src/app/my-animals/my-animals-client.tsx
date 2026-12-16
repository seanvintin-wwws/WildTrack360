'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Camera, FileText, LayoutGrid, List, NotebookPen, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AnimalDot } from '@/components/animal-dot';
import { SpeechButton } from '@/components/speech-button';
import { useToast } from '@/hooks/use-toast';
import { PHOTO_ACCEPT, preparePhotoForUpload, readUploadError } from '@/lib/upload-client';
import { getUserFriendlyErrorMessage } from '@/lib/user-friendly-error';
import { agoWords, calendarDaysBetween } from '@/lib/weigh-in';
import { cn } from '@/lib/utils';

export interface MyAnimal {
  id: string;
  name: string;
  species: string;
  photoUrl: string | null;
  lastWeight: { grams: number; date: string } | null;
  feed: string | null;
  reminders: { id: string; message: string }[];
}

const BIG = 'h-16 flex-col gap-1 text-base [&_svg]:!h-6 [&_svg]:!w-6';
/** On a computer, list rows use slim buttons so every animal fits on one screen. */
const BIG_IN_LIST = 'lg:h-11 lg:flex-row lg:gap-2 lg:px-3 lg:[&_svg]:!h-5 lg:[&_svg]:!w-5';

/** Grid or list is a computer-only choice. Phones and tablets always get one column. */
type View = 'grid' | 'list';
const VIEW_KEY = 'my-animals-view';

export default function MyAnimalsClient({
  animals,
  now,
  photosEnabled,
}: {
  animals: MyAnimal[];
  now: string;
  photosEnabled: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [noteFor, setNoteFor] = useState<MyAnimal | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const photoFor = useRef<MyAnimal | null>(null);
  const [view, setView] = useState<View>('grid');

  useEffect(() => {
    try {
      if (localStorage.getItem(VIEW_KEY) === 'list') setView('list');
    } catch {
      /* storage unavailable: stay on grid */
    }
  }, []);

  const chooseView = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* storage unavailable: lasts until the page is closed */
    }
  };

  if (animals.length === 0) {
    return (
      <div className="mt-4 space-y-4 text-lg">
        <p className="text-muted-foreground">You have no animals in your care right now.</p>
        <Button asChild variant="outline" className="h-12 text-base">
          <Link href="/animals">See all animal records</Link>
        </Button>
      </div>
    );
  }

  const saveNote = async () => {
    if (!noteFor || !note.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ animalId: noteFor.id, type: 'OTHER', description: note.trim() }),
      });
      if (!res.ok) throw new Error();
      toast({ title: 'Note saved', description: `Added to ${noteFor.name}.` });
      setNote('');
      setNoteFor(null);
    } catch {
      setError('Could not save. Your note is still here, so try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  const sendPhoto = async (file: File) => {
    const animal = photoFor.current;
    if (!animal) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', await preparePhotoForUpload(file));
      form.append('animalId', animal.id);
      form.append('description', 'Photo from carer');
      const res = await fetch('/api/upload', { method: 'POST', body: form });
      if (!res.ok)
        throw new Error(
          await readUploadError(res, 'Please try again when you have good reception.')
        );
      toast({ title: 'Photo saved', description: `Added to ${animal.name}.` });
      router.refresh();
    } catch (error) {
      toast({
        title: 'Photo not saved',
        description: getUserFriendlyErrorMessage(
          error,
          'Please try again when you have good reception.'
        ),
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const list = view === 'list';
  const big = cn(BIG, list && BIG_IN_LIST);

  return (
    <div className="mt-4 space-y-4">
      {animals.length > 1 && (
        <div className="lg:flex lg:items-center lg:justify-between">
          <Button
            asChild
            className="h-16 w-full gap-3 text-xl lg:h-12 lg:w-auto lg:px-6 lg:text-lg"
          >
            <Link href="/weigh-in">
              <Scale className="!h-7 !w-7 lg:!h-6 lg:!w-6" />
              Weigh them all
            </Link>
          </Button>
          <div role="group" aria-label="Layout" className="hidden gap-2 lg:flex">
            {(
              [
                ['grid', 'Grid', LayoutGrid],
                ['list', 'List', List],
              ] as const
            ).map(([value, label, Icon]) => (
              <Button
                key={value}
                variant="outline"
                aria-pressed={view === value}
                className={cn(
                  'h-12 gap-2 text-base',
                  view === value && 'border-primary bg-primary/10 text-primary'
                )}
                onClick={() => chooseView(value)}
              >
                <Icon />
                {label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <ul
        className={cn(
          'space-y-4',
          list
            ? 'lg:space-y-2'
            : 'lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 xl:grid-cols-3 min-[1700px]:grid-cols-4'
        )}
      >
        {animals.map((a) => (
          <li
            key={a.id}
            className={cn(
              'rounded-lg border bg-card p-4',
              list ? 'lg:flex lg:items-center lg:gap-6 lg:px-4 lg:py-2' : 'lg:flex lg:flex-col'
            )}
          >
            <div className={cn('flex items-center gap-3', list && 'lg:w-64 lg:shrink-0')}>
              {a.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.photoUrl}
                  alt=""
                  className={cn(
                    'h-16 w-16 shrink-0 rounded-md object-cover',
                    list && 'lg:h-11 lg:w-11'
                  )}
                />
              ) : null}
              <div className="min-w-0">
                <h2
                  className={cn(
                    'flex items-center gap-2 text-2xl font-semibold',
                    list && 'lg:text-xl'
                  )}
                >
                  <AnimalDot name={a.name} />
                  <Link
                    href={`/animals/${a.id}`}
                    className="truncate underline-offset-4 hover:underline"
                  >
                    {a.name}
                  </Link>
                </h2>
                <p className="text-base text-muted-foreground">{a.species}</p>
              </div>
            </div>

            <div
              className={cn(
                'mt-3 space-y-1 text-lg',
                list && 'lg:mt-0 lg:min-w-0 lg:flex-1 lg:space-y-0 lg:text-base'
              )}
            >
              <p>
                {a.lastWeight ? (
                  <>
                    <strong>{a.lastWeight.grams} g</strong>, weighed{' '}
                    {agoWords(calendarDaysBetween(a.lastWeight.date, now))}
                  </>
                ) : (
                  'Not weighed yet'
                )}
              </p>
              {a.feed && (
                <p>
                  Milk today: <strong>{a.feed}</strong>
                </p>
              )}
              {a.reminders.map((r) => (
                <p key={r.id} className="flex gap-2 rounded-md bg-amber-50 p-2 text-amber-900">
                  <Bell className="mt-1 h-5 w-5 shrink-0" />
                  {r.message}
                </p>
              ))}
            </div>

            <div
              className={cn(
                'mt-4 grid gap-2',
                photosEnabled ? 'grid-cols-4' : 'grid-cols-3',
                // Grid: line the buttons up along each row, however long the text above.
                list ? 'lg:mt-0 lg:flex lg:shrink-0' : 'lg:mt-auto lg:pt-4'
              )}
            >
              <Button asChild className={big}>
                <Link href={`/weigh-in?animal=${a.id}`}>
                  <Scale />
                  Weigh
                </Link>
              </Button>
              <Button
                variant="outline"
                className={big}
                onClick={() => {
                  if (noteFor?.id !== a.id) setNote('');
                  setError(null);
                  setNoteFor(a);
                }}
              >
                <NotebookPen />
                Note
              </Button>
              {photosEnabled && (
                <Button
                  variant="outline"
                  className={big}
                  disabled={busy}
                  onClick={() => {
                    photoFor.current = a;
                    photoInput.current?.click();
                  }}
                >
                  <Camera />
                  Photo
                </Button>
              )}
              <Button asChild variant="outline" className={big}>
                <Link href={`/animals/${a.id}/handover`}>
                  <FileText />
                  Hand over
                </Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <input
        ref={photoInput}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        aria-label="Choose a photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) sendPhoto(file);
        }}
      />

      <Dialog open={noteFor !== null} onOpenChange={(open) => !open && !busy && setNoteFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-2xl">Note for {noteFor?.name}</DialogTitle>
            <DialogDescription className="text-base">
              Anything worth remembering: appetite, droppings, injuries, vet advice.
            </DialogDescription>
          </DialogHeader>
          <SpeechButton
            label="Say the note"
            onText={(t) => setNote((n) => (n.trim() ? `${n.trim()} ${t}` : t))}
          />
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="Note"
            rows={5}
            className="!text-lg"
          />
          {error && (
            <p role="alert" className="text-base text-destructive">
              {error}
            </p>
          )}
          <Button className="h-14 text-lg" disabled={busy || !note.trim()} onClick={saveNote}>
            {busy ? 'Saving…' : 'Save note'}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
