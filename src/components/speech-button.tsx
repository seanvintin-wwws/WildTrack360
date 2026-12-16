'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The parts of the browser's speech recognition we use (not in TypeScript's DOM types). */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null;
}

/** Reads text aloud where the browser can. Never throws. */
export function speak(text: string): void {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-AU';
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* no speech on this device */
  }
}

/**
 * Big "tap and talk" button. `onText` gets everything said, once the person
 * taps stop or goes quiet. Where the browser has no speech recognition it shows
 * a hint to use the keyboard's own microphone instead.
 */
export function SpeechButton({
  onText,
  label = 'Speak',
  className,
}: {
  onText: (text: string) => void;
  label?: string;
  className?: string;
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const heard = useRef('');

  useEffect(() => {
    setSupported(recognitionClass() !== null);
    return () => {
      if (recognition.current) {
        recognition.current.onend = null;
        recognition.current.abort();
      }
    };
  }, []);

  if (supported === null) return null;
  if (!supported) {
    return (
      <p className="text-base text-muted-foreground">
        To talk instead of typing, tap the box and use the microphone on your keyboard.
      </p>
    );
  }

  const start = () => {
    const Cls = recognitionClass();
    if (!Cls) return;
    const r = new Cls();
    r.lang = 'en-AU';
    r.continuous = true;
    r.interimResults = false;
    heard.current = '';
    setError(null);
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) heard.current += ` ${e.results[i][0].transcript}`;
      }
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('The microphone is blocked. Allow it in your browser, or just type.');
      } else if (e.error === 'no-speech') {
        setError("Didn't hear anything. Tap and try again.");
      } else if (e.error !== 'aborted') {
        setError('Speech is not working right now. You can still type.');
      }
    };
    r.onend = () => {
      setListening(false);
      recognition.current = null;
      const text = heard.current.trim();
      if (text) onText(text);
    };
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError('Speech is not working right now. You can still type.');
    }
  };

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant={listening ? 'destructive' : 'outline'}
        className={cn('h-14 w-full gap-3 text-lg', className)}
        onClick={() => (listening ? recognition.current?.stop() : start())}
        aria-pressed={listening}
      >
        {listening ? <Square className="!h-5 !w-5" /> : <Mic className="!h-6 !w-6" />}
        {listening ? 'Listening… tap when done' : label}
      </Button>
      {error && (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
