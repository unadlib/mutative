'use client';

import type { Locale } from '@/lib/i18n';
import { translator } from '@/lib/messages';
import { ArrowRight, Circle, CircleCheck } from 'lucide-react';
import { useState } from 'react';

const steps = {
  update: {
    label: 'Update',
    code: 'create(base, recipe, { enablePatches: true })',
    title: 'Next state',
    note: 'A changed, so it gets a new object. B moved and kept its reference.',
  },
  replay: {
    label: 'Replay',
    code: 'apply(base, patches)',
    title: 'Replayed state',
    note: 'Forward patches reproduce the update. They can copy unchanged objects.',
  },
  undo: {
    label: 'Undo',
    code: 'apply(next, inverse)',
    title: 'Restored state',
    note: 'Inverse patches restore the order and values. References can change.',
  },
};

type Step = keyof typeof steps;
type Queue = { id: string; done: boolean; shared: boolean }[];

export function QueueExample({
  locale,
  states,
}: {
  locale: Locale;
  states: Record<Step | 'base', Queue>;
}) {
  const t = translator(locale);
  const [step, setStep] = useState<Step>('update');
  const current = steps[step];

  function queue(key: Step | 'base', title: string) {
    return (
      <div className="min-w-0 flex-1">
        <h3 className="mb-3 text-sm font-medium">{title}</h3>
        <ol className="space-y-2">
          {states[key].map(({ id, done, shared }) => {
            const Icon = done ? CircleCheck : Circle;
            return (
              <li
                key={id}
                className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border bg-fd-background px-3 py-2 text-sm"
              >
                <Icon
                  aria-hidden
                  className={`size-4 ${done ? 'text-[#b85e00] dark:text-fd-primary' : 'text-fd-muted-foreground'}`}
                />
                <span className="font-medium">
                  {t('Task')} {id}
                </span>
                <span className="text-fd-muted-foreground">
                  {done ? t('Done') : t('Open')}
                </span>
                {key !== 'base' && (
                  <span className="ms-auto rounded-md bg-fd-muted px-2 py-1 text-xs">
                    {shared ? t('Same reference') : t('New reference')}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div className="mt-10 rounded-2xl border bg-fd-card/50 shadow-sm">
      <div className="flex flex-col items-start gap-3 border-b px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div
          role="group"
          aria-label={t('Queue operation')}
          className="flex rounded-lg border bg-fd-background p-1"
        >
          {(Object.keys(steps) as Step[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={step === key}
              onClick={() => setStep(key)}
              className="min-h-10 rounded-md px-3 py-2 text-sm font-medium text-fd-muted-foreground transition-colors hover:text-fd-foreground aria-pressed:bg-fd-accent aria-pressed:text-fd-foreground aria-pressed:shadow-sm"
            >
              {t(steps[key].label)}
            </button>
          ))}
        </div>
        <code className="min-h-8 content-center text-balance text-xs text-fd-muted-foreground sm:min-h-5 sm:text-sm">
          {current.code}
        </code>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="flex flex-col gap-3 p-4 sm:p-6 md:flex-row md:items-center md:gap-6">
          {queue('base', t('Original state'))}
          <ArrowRight
            aria-hidden
            className="size-5 rotate-90 self-center text-fd-muted-foreground md:rotate-0"
          />
          {queue(step, t(current.title))}
        </div>
        <p className="min-h-18 content-center border-t px-4 py-4 text-sm text-fd-muted-foreground sm:min-h-0 sm:px-6">
          {t(current.note)}
        </p>
      </div>
    </div>
  );
}
