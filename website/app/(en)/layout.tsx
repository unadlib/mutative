import { Provider } from '@/components/provider';
import { benchmarkRun, speedups } from '@/lib/benchmarks';
import { createMetadata, metadataBase } from '@/lib/metadata';
import type { Metadata } from 'next';
import '../global.css';

export const metadata: Metadata = {
  metadataBase,
  icons: '/img/favicon.ico',
  ...createMetadata({
    title: {
      default:
        'Mutative - A JavaScript library for efficient immutable updates',
      template: '%s | Mutative',
    },
    description: `Immutable updates in JavaScript. Across ${benchmarkRun.selectedWorkloads} selected workloads, Mutative ${benchmarkRun.mutative} was ${speedups.matched.factor}x as fast as Immer ${benchmarkRun.immer} with matched settings and ${speedups.defaults.factor}x with defaults (geometric means).`,
  }),
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
