import { translator } from '@/lib/messages';
import { localePath, type Locale } from '@/lib/i18n';
import {
  Copy,
  FileDiff,
  PencilLine,
  ShieldCheck,
  Snowflake,
  Tags,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { allSpeedups, benchmarkRun, speedups } from '@/lib/benchmarks';
import Link from 'next/link';
import { SectionHeading } from './section-heading';

// The features and benefits of the introduction in the docs.
const features: {
  icon: LucideIcon;
  title: string;
  description: string;
  href: string;
}[] = [
  {
    icon: PencilLine,
    title: 'Mutation makes immutable updates',
    description:
      'Immutable updates of objects, arrays, Sets and Maps, written as mutations of a draft.',
    href: '/docs/getting-started/usages',
  },
  {
    icon: Zap,
    title: 'High performance',
    description: `With default settings, Mutative ${benchmarkRun.mutative} was ${speedups.defaults.factor}x as fast as Immer ${benchmarkRun.immer} across ${benchmarkRun.selectedWorkloads} selected workloads and ${allSpeedups.defaults.factor}x across all ${benchmarkRun.workloads} (geometric means).`,
    href: '/docs/getting-started/performance',
  },
  {
    icon: Snowflake,
    title: 'Optional freezing',
    description:
      'No freezing of immutable data by default, and auto-freeze when you want it.',
    href: '/docs/advanced-guides/auto-freeze',
  },
  {
    icon: FileDiff,
    title: 'JSON Patch',
    description:
      'Patches and inverse patches of each update, which can be JSON Patch operations.',
    href: '/docs/advanced-guides/patches',
  },
  {
    icon: Copy,
    title: 'Custom shallow copy',
    description:
      'Your own shallow copy for more types of immutable data, such as class instances.',
    href: '/docs/advanced-guides/mark',
  },
  {
    icon: Tags,
    title: 'Non-invasive marking',
    description:
      'Mark immutable and mutable data without changing its structure.',
    href: '/docs/advanced-guides/mark',
  },
  {
    icon: ShieldCheck,
    title: 'Strict mode',
    description:
      'Explicit reads of data that is not drafted, which a recipe could otherwise change in place.',
    href: '/docs/advanced-guides/strict-mode',
  },
  {
    icon: Workflow,
    title: 'Reducers',
    description:
      'Producers that work as reducers, with Redux and any other immutable state library.',
    href: '/docs/advanced-guides/currying',
  },
];

export function Features({ locale = 'en' }: { locale?: Locale }) {
  const t = translator(locale);
  return (
    <section className="border-y bg-fd-card/50">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-20 md:py-28">
        <SectionHeading
          eyebrow={t('Features')}
          title={t('Everything immutable updates need')}
        >
          {t(
            'Drafts for every data structure, with patches, freezing, marks and strict mode when you need them.'
          )}
        </SectionHeading>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, description, href }) => (
            <Link
              key={title}
              href={localePath(href, locale)}
              className="group rounded-2xl border bg-fd-background p-6 transition-colors hover:border-fd-primary/50 hover:bg-fd-accent/40"
            >
              <div className="inline-flex size-10 items-center justify-center rounded-xl bg-fd-primary/10 text-fd-primary ring-1 ring-fd-primary/20">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-5 font-semibold">{t(title)}</h3>
              <p className="mt-2 text-sm text-fd-muted-foreground">
                {locale === 'zh' && title === 'High performance'
                  ? `各自使用默认配置时，Mutative ${benchmarkRun.mutative} 的速度在 ${benchmarkRun.selectedWorkloads} 项选定工作负载中为 Immer ${benchmarkRun.immer} 的 ${speedups.defaults.factor} 倍，在全部 ${benchmarkRun.workloads} 项中为 ${allSpeedups.defaults.factor} 倍（几何平均值）。`
                  : t(description)}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
