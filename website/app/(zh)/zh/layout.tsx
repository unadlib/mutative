import { plainTagline } from '@/lib/messages';
import { Provider } from '@/components/provider';
import { createMetadata, metadataBase } from '@/lib/metadata';
import { allSpeedups, benchmarkRun } from '@/lib/benchmarks';
import '../../global.css';

export const metadata = {
  metadataBase,
  icons: '/img/favicon.ico',
  ...createMetadata(
    {
      title: {
        default: `Mutative - ${plainTagline('zh')}`,
        template: '%s | Mutative',
      },
      description: `JavaScript 不可变更新。全部 ${benchmarkRun.workloads} 项工作负载中，按 Immer ${benchmarkRun.immer} 与 Mutative ${benchmarkRun.mutative} 的耗时比计算，各自默认配置下的几何平均值为 ${allSpeedups.defaults.factor} 倍，相同配置下为 ${allSpeedups.matched.factor} 倍。`,
    },
    'zh'
  ),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider locale="zh">{children}</Provider>
      </body>
    </html>
  );
}
