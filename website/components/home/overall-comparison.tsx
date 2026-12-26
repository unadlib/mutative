import { translator } from '@/lib/messages';
import { localePath, type Locale } from '@/lib/i18n';
import {
  allSpeedups,
  benchmarkComparison,
  benchmarkRun,
  speedups,
} from '@/lib/benchmarks';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { series, type SeriesKey } from './benchmark-series';

// Mutative's time is the 1x baseline for both comparisons.
const factors: Record<SeriesKey, number> = {
  mutative: 1,
  immer: speedups.matched.factor,
  immerAutoFreeze: speedups.defaults.factor,
};

const labels: Record<SeriesKey, string> = {
  mutative: 'Mutative',
  immer: 'Immer (matched)',
  immerAutoFreeze: 'Immer (defaults)',
};

const slowest = Math.max(...Object.values(factors));

// Seconds that the longest bar grows for, and before the bars start. The bars
// grow at one speed, so each stops after a time proportional to its length.
const duration = 2.4;
const delay = 0.4;

/**
 * The overall comparison of the hero. It is animated in CSS alone, so it runs
 * without JavaScript and on the compositor; see `.race-bar` in
 * `app/global.css`.
 */
export function OverallComparison({ locale = 'en' }: { locale?: Locale }) {
  const t = translator(locale);
  return (
    <figure className="mt-8 w-full max-w-[640px] rounded-2xl border bg-fd-card/90 p-5 text-left shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="text-sm font-medium">{benchmarkComparison}</p>
        <p className="text-xs text-fd-muted-foreground">
          {locale === 'zh'
            ? `${benchmarkRun.selectedWorkloads} 项选定工作负载 · 耗时越短越好`
            : `${benchmarkRun.selectedWorkloads} selected workloads · less time is better`}
        </p>
      </div>
      <ul className="mt-3">
        {series.map(({ key, color }) => {
          const ratio = factors[key] / slowest;
          const timing = {
            '--race-duration': `${(duration * ratio).toFixed(3)}s`,
            '--race-delay': `${delay}s`,
          } as CSSProperties;
          return (
            <li
              key={key}
              className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-x-2 sm:grid-cols-[8.75rem_minmax(0,1fr)]"
            >
              <span className="whitespace-nowrap text-xs text-fd-muted-foreground sm:text-sm">
                {t(labels[key])}
              </span>
              <div className="flex h-7 items-center" style={timing}>
                <div
                  aria-hidden
                  className="h-2.5 shrink-0"
                  style={{ width: `calc((100% - 3.5rem) * ${ratio})` }}
                >
                  <div
                    className={`race-bar h-full origin-left rounded-r-[4px] ${color}`}
                  />
                </div>
                <span
                  className={`race-value ml-2 whitespace-nowrap text-sm ${
                    key === 'mutative'
                      ? 'font-semibold text-fd-foreground'
                      : 'text-fd-muted-foreground'
                  }`}
                >
                  {locale === 'zh' ? `${factors[key]} 倍` : `${factors[key]}x`}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <figcaption className="mt-3 text-xs text-fd-muted-foreground">
        {locale === 'zh'
          ? `图中倍数为 Immer 与 Mutative 耗时比的几何平均值。Immer 的数组方法插件关闭。默认配置下仅 Immer 自动冻结，双方均关闭补丁。全部 ${benchmarkRun.workloads} 项工作负载中，相同配置和默认配置的耗时比分别为 ${allSpeedups.matched.factor} 倍和 ${allSpeedups.defaults.factor} 倍。`
          : `Ratios are geometric means of Immer’s time divided by Mutative’s, with Immer’s array-method plugin off. By default, only Immer auto-freezes and neither library generates patches. Across all ${benchmarkRun.workloads} workloads, the ratios are ${allSpeedups.matched.factor}x and ${allSpeedups.defaults.factor}x.`}{' '}
        <Link
          href={localePath('/docs/getting-started/performance', locale)}
          className="inline-flex items-center gap-1 font-medium text-fd-foreground underline decoration-fd-primary underline-offset-4 transition-opacity hover:opacity-80"
        >
          {t('See the benchmarks')}
          <ArrowRight className="size-3" />
        </Link>
      </figcaption>
    </figure>
  );
}
