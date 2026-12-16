'use client';

import { useEffect, useState } from 'react';
import { LayoutGrid, List } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type LayoutView = 'grid' | 'list';

/** Grid or list, remembered in this browser. Starts on grid. */
export function useLayoutView(storageKey: string): [LayoutView, (next: LayoutView) => void] {
  const [view, setView] = useState<LayoutView>('grid');

  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey) === 'list') setView('list');
    } catch {
      /* storage unavailable: stay on grid */
    }
  }, [storageKey]);

  const choose = (next: LayoutView) => {
    setView(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* storage unavailable: lasts until the page is closed */
    }
  };

  return [view, choose];
}

/** Computer-only buttons. Phones and tablets always get one column. */
export function LayoutToggle({
  view,
  onChange,
}: {
  view: LayoutView;
  onChange: (next: LayoutView) => void;
}) {
  return (
    <div role="group" aria-label="Layout" className="hidden gap-2 lg:flex">
      {(
        [
          ['grid', 'Grid', LayoutGrid],
          ['list', 'List', List],
        ] as const
      ).map(([value, label, Icon]) => (
        <Button
          key={value}
          type="button"
          variant="outline"
          aria-pressed={view === value}
          className={cn(
            'h-12 gap-2 text-base',
            view === value && 'border-primary bg-primary/10 text-primary'
          )}
          onClick={() => onChange(value)}
        >
          <Icon />
          {label}
        </Button>
      ))}
    </div>
  );
}
