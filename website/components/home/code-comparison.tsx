import { translator } from '@/lib/messages';
import { localePath, type Locale } from '@/lib/i18n';
import { highlight } from 'fumadocs-core/highlight';
import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { SectionHeading } from './section-heading';

// The example of the introduction in the docs.
const spreadCode = `const nextState = {
  ...state,
  list: [
    ...state.list.slice(0, 2),
    {
      ...state.list[2],
      done: true,
    },
    { text: 'Learn Mutative', done: true },
  ],
};`;

const mutativeCode = `import { create } from 'mutative';

const nextState = create(state, (draft) => {
  draft.list[2].done = true;
  draft.list.push({ text: 'Learn Mutative', done: true });
});`;

function Code({ code, title }: { code: string; title: string }) {
  return highlight(code, {
    lang: 'ts',
    components: {
      pre: ({ ref: _ref, ...props }) => (
        <CodeBlock
          {...props}
          title={title}
          className={`${props.className ?? ''} my-0`}
        >
          <Pre>{props.children}</Pre>
        </CodeBlock>
      ),
    },
  });
}

export function CodeComparison({ locale = 'en' }: { locale?: Locale }) {
  const t = translator(locale);
  return (
    <section className="mx-auto w-full max-w-[1100px] px-4 py-20 md:py-28">
      <SectionHeading
        eyebrow={t('Everyday updates')}
        title={t('Write natural JavaScript')}
      >
        {t(
          'Mark the third task as done and add a fourth. Both versions keep the first two tasks by reference. With Mutative, you only write the changes.'
        )}
      </SectionHeading>
      <div className="mt-12 grid items-start gap-6 lg:grid-cols-[5fr_6fr]">
        {/* Grid items shrink below the width of their code. */}
        <div className="min-w-0">
          <p className="mb-3 text-sm font-medium text-fd-muted-foreground">
            {t('Spread syntax')}
          </p>
          <Code code={spreadCode} title="reducer.ts" />
        </div>
        <div className="min-w-0">
          <p className="mb-3 text-sm font-medium text-[#a34d00] dark:text-fd-primary">
            {t('With Mutative')}
          </p>
          <div className="rounded-xl shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-fd-primary)_45%,transparent),0_16px_48px_-16px_color-mix(in_oklab,var(--color-fd-primary)_45%,transparent)]">
            <Code code={mutativeCode} title="reducer.ts" />
          </div>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium">
        <Link
          href={localePath('/docs/getting-started/usages', locale)}
          className="inline-flex items-center gap-1 underline decoration-fd-primary underline-offset-4 hover:opacity-80"
        >
          {t('Update objects, arrays, Maps and Sets')}
          <ArrowRight className="size-3.5" />
        </Link>
        <Link
          href={localePath('/docs/advanced-guides/currying', locale)}
          className="inline-flex items-center gap-1 underline decoration-fd-primary underline-offset-4 hover:opacity-80"
        >
          {t('Write a reusable reducer')}
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}
