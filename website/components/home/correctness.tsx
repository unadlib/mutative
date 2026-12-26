import assert from 'node:assert/strict';
import { apply, create, isDraft } from '../../../src';
import { localePath, type Locale } from '@/lib/i18n';
import { translator } from '@/lib/messages';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { QueueExample } from './queue-example';
import { SectionHeading } from './section-heading';

// Run the guide's example during static rendering. Only the resulting data
// goes to the browser, so the site needs neither a package release nor dist/.
function checkQueue() {
  const base = [
    { id: 'A', done: false },
    { id: 'B', done: false },
  ];
  const before = structuredClone(base);
  const [next, patches, inverse] = create(
    base,
    (draft) => {
      const task = draft.shift()!;
      assert.ok(isDraft(task));
      task.done = true;
      draft.push(task);
    },
    { enablePatches: true }
  );
  const replayed = apply(base, patches);
  const undone = apply(next, inverse);
  assert.deepStrictEqual(base, before);
  assert.deepStrictEqual(next, [before[1], { id: 'A', done: true }]);
  assert.equal(next[0], base[1]);
  assert.notEqual(next[1], base[0]);
  assert.deepStrictEqual(replayed, next);
  assert.deepStrictEqual(undone, before);

  const describe = (tasks: typeof base) =>
    tasks.map((task) => ({ ...task, shared: base.includes(task) }));
  return {
    base: describe(base),
    update: describe(next),
    replay: describe(replayed),
    undo: describe(undone),
  };
}

export function Correctness({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section className="border-t">
      <div className="mx-auto max-w-[920px] px-4 py-20 md:py-28">
        <SectionHeading
          eyebrow={t('Drafts and patches')}
          title={t('Correctness you can verify')}
        >
          {t(
            'Mark task A as done and move it to the back of the queue. Compare the original with the update, then replay or undo it.'
          )}
        </SectionHeading>
        <QueueExample locale={locale} states={checkQueue()} />
        <p className="mt-8 text-center text-sm text-fd-muted-foreground">
          {t(
            'Our array tests cover all 4,913 three-step sequences drawn from 17 operations.'
          )}{' '}
          <Link
            href={localePath('/docs/getting-started/correctness', locale)}
            className="inline-flex items-center gap-1 font-medium text-fd-foreground underline decoration-fd-primary underline-offset-4 hover:opacity-80"
          >
            {t('See the code and tests')}
            <ArrowRight className="size-3.5" />
          </Link>
        </p>
      </div>
    </section>
  );
}
