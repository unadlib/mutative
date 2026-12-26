import { translator } from '@/lib/messages';
import { localePath, type Locale } from '@/lib/i18n';
import {
  ArrowRight,
  FileDiff,
  ShieldCheck,
  Snowflake,
  Tags,
} from 'lucide-react';
import Link from 'next/link';
import { SectionHeading } from './section-heading';

const options = [
  {
    icon: ShieldCheck,
    title: 'Strict mode',
    name: 'strict',
    description:
      'Catch reads of objects that Mutative cannot draft, such as dates.',
    href: '/docs/advanced-guides/strict-mode',
  },
  {
    icon: Snowflake,
    title: 'Auto-freeze',
    name: 'enableAutoFreeze',
    description:
      'Freeze the result to catch accidental writes after an update.',
    href: '/docs/advanced-guides/auto-freeze',
  },
  {
    icon: FileDiff,
    title: 'Patches',
    name: 'enablePatches',
    description:
      'Generate forward and inverse patches to replay or undo changes.',
    href: '/docs/advanced-guides/patches',
  },
  {
    icon: Tags,
    title: 'Custom drafts',
    name: 'mark',
    description: 'Choose which class instances to draft and how to copy them.',
    href: '/docs/advanced-guides/mark',
  },
];

export function Features({ locale = 'en' }: { locale?: Locale }) {
  const t = translator(locale);
  return (
    <section className="mx-auto w-full max-w-[1100px] border-b px-4 py-20 md:py-28">
      <SectionHeading
        eyebrow={t('Per-call options')}
        title={t('Control when you need it')}
      >
        {t(
          'Start with create(base, recipe). All four options are off by default. Enable them for a single update or share settings across your app.'
        )}
      </SectionHeading>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {options.map(({ icon: Icon, title, name, description, href }) => (
          <Link
            key={name}
            href={localePath(href, locale)}
            className="group rounded-2xl border bg-fd-card/50 p-6 transition-colors hover:border-fd-primary/50 hover:bg-fd-accent/40"
          >
            <div className="inline-flex size-10 items-center justify-center rounded-xl bg-fd-primary/10 text-[#a34d00] ring-1 ring-fd-primary/20 dark:text-fd-primary">
              <Icon className="size-5" />
            </div>
            <h3 className="mt-5 font-semibold">{t(title)}</h3>
            <code className="text-xs text-fd-muted-foreground">{name}</code>
            <p className="mt-3 text-sm text-fd-muted-foreground">
              {t(description)}
            </p>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-center text-sm">
        <Link
          href={localePath('/docs/api-reference/makecreator', locale)}
          className="inline-flex items-center gap-1 font-medium underline decoration-fd-primary underline-offset-4 hover:opacity-80"
        >
          {t('Set shared defaults with makeCreator()')}
          <ArrowRight className="size-3.5" />
        </Link>
      </p>
    </section>
  );
}
