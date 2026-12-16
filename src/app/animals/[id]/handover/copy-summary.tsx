'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

/** Copies a plain summary that pastes neatly into WhatsApp or an email. */
export function CopySummary({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  return (
    <Button
      variant="outline"
      className="h-12 text-base"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 3000);
        } catch {
          toast({ title: 'Could not copy', description: 'Use Print instead.', variant: 'destructive' });
        }
      }}
    >
      {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
      {copied ? 'Copied' : 'Copy for WhatsApp'}
    </Button>
  );
}
