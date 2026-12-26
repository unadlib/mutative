import { plainTagline } from '@/lib/messages';
import { Provider } from '@/components/provider';
import { allSpeedups, benchmarkRun } from '@/lib/benchmarks';
import { createMetadata, metadataBase } from '@/lib/metadata';
import type { Metadata } from 'next';
import '../global.css';

export const metadata: Metadata = {
  metadataBase,
  icons: '/img/favicon.ico',
  ...createMetadata({
    title: {
      default: `Mutative - ${plainTagline('en')}`,
      template: '%s | Mutative',
    },
    description: `Immutable updates in JavaScript. Across all ${benchmarkRun.workloads} workloads, Mutative ${benchmarkRun.mutative} was ${allSpeedups.defaults.factor}× as fast as Immer ${benchmarkRun.immer} with defaults and ${allSpeedups.matched.factor}× with matched settings (geometric means).`,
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
