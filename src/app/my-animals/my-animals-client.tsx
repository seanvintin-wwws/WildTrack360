'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Camera, FileText, NotebookPen, Scale } from 'lucide-react';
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
import { preparePhotoForUpload, readUploadError } from '@/lib/upload-client';
import { getUserFriendlyErrorMessage } from '@/lib/user-friendly-error';
import { agoWords, calendarDaysBetween } from '@/lib/weigh-in';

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
      if (!res.ok) throw new Error(await readUploadError(res, 'Please try again when you have good reception.'));
      toast({ title: 'Photo saved', description: `Added to ${animal.name}.` });
      router.refresh();
    } catch (error) {
      toast({
        title: 'Photo not saved',
        description: getUserFriendlyErrorMessage(error, 'Please try again when you have good reception.'),
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 space-y-4">
      {animals.length > 1 && (
        <Button asChild className="h-16 w-full gap-3 text-xl">
          <Link href="/weigh-in">
            <Scale className="!h-7 !w-7" />
            Weigh them all
          </Link>
        </Button>
      )}

      <ul className="space-y-4">
        {animals.map((a) => (
          <li key={a.id} className="rounded-lg border bg-card p-4">
            <div className="flex items-center gap-3">
              {a.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-md object-cover" />
              ) : null}
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-2xl font-semibold">
                  <AnimalDot name={a.name} />
                  <Link href={`/animals/${a.id}`} className="truncate underline-offset-4 hover:underline">
                    {a.name}
                  </Link>
                </h2>
                <p className="text-base text-muted-foreground">{a.species}</p>
              </div>
            </div>

            <div className="mt-3 space-y-1 text-lg">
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

            <div className={`mt-4 grid gap-2 ${photosEnabled ? 'grid-cols-4' : 'grid-cols-3'}`}>
              <Button asChild className={BIG}>
                <Link href={`/weigh-in?animal=${a.id}`}>
                  <Scale />
                  Weigh
                </Link>
              </Button>
              <Button
                variant="outline"
                className={BIG}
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
                  className={BIG}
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
              <Button asChild variant="outline" className={BIG}>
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
        accept="image/jpeg,image/png,image/webp"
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
