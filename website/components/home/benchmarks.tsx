import { translator } from '@/lib/messages';
import { localePath, type Locale } from '@/lib/i18n';
import {
  allSpeedups,
  benchmarkComparison,
  benchmarkRun,
} from '@/lib/benchmarks';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { BenchmarkChart } from './benchmark-chart';
import { SectionHeading } from './section-heading';

export function Benchmarks({ locale = 'en' }: { locale?: Locale }) {
  const t = translator(locale);
  const resultCard = (
    label: string,
    { factor, faster, cases, slower }: typeof allSpeedups.defaults
  ) => ({
    label,
    value: locale === 'zh' ? `${factor} 倍` : `${factor}×`,
    detail:
      locale === 'zh'
        ? `${cases} 组可比结果中，Mutative 在 ${faster} 组中更快，在 ${slower} 组中更慢。`
        : `Mutative was faster in ${faster} of ${cases} cases and slower in ${slower}.`,
  });
  const stats = [
    resultCard(t('Each library’s defaults'), allSpeedups.defaults),
    resultCard(t('Matched settings'), allSpeedups.matched),
    {
      value: benchmarkRun.workloads,
      label: t('Workloads in the full suite'),
      detail: t('Every result checked against hand-written reducers'),
    },
  ];
  return (
    <section className="border-y bg-fd-card/50">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-20 md:py-28">
        <SectionHeading
          eyebrow={benchmarkComparison}
          title={t('Performance out of the box')}
        >
          {t(
            'Mutative optimizes common array operations automatically. The ratios below are geometric means of Immer time divided by Mutative time across the full suite.'
          )}
        </SectionHeading>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="relative overflow-hidden rounded-2xl border bg-fd-background p-6 md:p-8"
            >
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-fd-primary to-transparent"
              />
              <p className="text-4xl font-semibold tracking-tight md:text-5xl">
                {stat.value}
              </p>
              <p className="mt-3 font-medium">{stat.label}</p>
              <p className="mt-1 text-sm text-fd-muted-foreground">
                {stat.detail}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <BenchmarkChart locale={locale} />
        </div>
        <p className="mt-8 text-center text-sm text-fd-muted-foreground">
          {t(
            'Cases within 5% count as ties. Explore the timings, slower cases and test settings.'
          )}{' '}
          <Link
            href={localePath('/docs/getting-started/performance', locale)}
            className="inline-flex items-center gap-1 font-medium text-fd-foreground underline decoration-fd-primary underline-offset-4 transition-opacity hover:opacity-80"
          >
            {t('See the benchmarks')}
            <ArrowRight className="size-3.5" />
          </Link>
        </p>
      </div>
    </section>
  );
}
