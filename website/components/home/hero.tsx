import { translator } from '@/lib/messages';
import { localePath, type Locale } from '@/lib/i18n';
import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { GitHubButton } from './github-button';
import { InstallCommand } from './install-command';
import { OverallComparison } from './overall-comparison';

// Darker in light mode, so that the words keep a 3:1 contrast.
const brandText =
  'bg-linear-to-r from-[#a84a00] to-[#c05a00] bg-clip-text text-transparent dark:from-[#ff8800] dark:to-[#ffb24d] forced-colors:text-[CanvasText]';

export function Hero({ locale = 'en' }: { locale?: Locale }) {
  const t = translator(locale);
  return (
    <section className="relative overflow-hidden border-b">
      {/* A grid that fades out, under a glow of the primary color. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--color-fd-border) 1px, transparent 1px), linear-gradient(to bottom, var(--color-fd-border) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage:
            'radial-gradient(ellipse 70% 60% at 50% 0%, black 40%, transparent 100%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[min(1000px,140vw)] -translate-x-1/2 rounded-full bg-fd-primary/25 blur-[120px]"
      />
      <div className="relative mx-auto flex max-w-[1100px] flex-col items-center px-4 pb-16 pt-10 text-center md:pb-24 md:pt-12">
        <Image
          src="/img/logo.svg"
          alt="Mutative"
          width={96}
          height={96}
          loading="eager"
          className="size-18 drop-shadow-[0_8px_32px_rgba(255,136,0,0.35)] md:size-24"
        />
        <h1
          className={`mt-6 font-bold leading-[1.1] tracking-tight lg:text-7xl ${
            locale === 'en'
              ? 'text-[clamp(1.5rem,7.5vw,3.75rem)]'
              : 'text-[clamp(2rem,9vw,3.5rem)] sm:text-6xl'
          }`}
        >
          <span className={brandText}>{t('Better')}</span>
          {locale === 'en' ? ' ' : null}
          {t('immutability')}
          <br />
          <span className={brandText}>{t('Faster')}</span>
          {locale === 'en' ? ' ' : null}
          {t('immutable updates')}
        </h1>
        <p className="mt-6 max-w-[660px] text-balance text-lg text-[#5d5d5d] dark:text-[#bdbdbd] md:text-xl">
          {t(
            'Write immutable updates with familiar JavaScript. Mutative tracks edits on a draft and reuses unchanged objects. No plugins or configuration required.'
          )}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={localePath('/docs/intro', locale)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-fd-primary px-6 font-semibold text-fd-primary-foreground shadow-[0_8px_24px_-8px_rgba(255,136,0,0.6)] transition-colors hover:bg-fd-primary/90"
          >
            {t('Get Started')}
            <ArrowRight className="size-4" />
          </Link>
          <GitHubButton />
          <InstallCommand locale={locale} />
        </div>
        <OverallComparison locale={locale} />
      </div>
    </section>
  );
}
