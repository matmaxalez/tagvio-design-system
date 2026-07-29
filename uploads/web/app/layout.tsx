import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import './globals.css';
import ServiceWorkerRegistration from './service-worker-registration';
import { THEME_INIT_SCRIPT } from '../lib/theme';
import { serializeRuntimeEnv } from '../lib/runtime-env';
import { localeDir, type Locale } from '../i18n/config';

export const metadata: Metadata = {
  title: 'Tagv',
  description: 'Social media planning, publishing and analytics platform.',
  manifest: '/manifest.json',
  icons: {
    icon: ['/icon-192.png', '/icon-512.png'],
    apple: '/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Tagv',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3B49DF',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reading headers() opts into dynamic rendering, which causes Next.js to
  // propagate the x-nonce set by middleware to all inline <script> tags it
  // generates (RSC flight data, bootstrap). Without this call the layout is
  // statically rendered and nonces are never applied to inline scripts,
  // causing CSP to block them.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const locale = await getLocale();

  // Injected into the client as window.__ENV__ so the browser learns the API/app
  // origins at runtime (read from container env), instead of baking them at build.
  const runtimeEnv = { apiUrl: process.env.API_URL, appUrl: process.env.APP_URL };

  return (
    <html lang={locale} dir={localeDir(locale as Locale)} suppressHydrationWarning>
      <head>
        {/* Set the theme class before first paint to avoid a flash of the
            wrong theme. Carries the CSP nonce so script-src 'nonce-…' allows it. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* Runtime config for the client (API origin). Carries the CSP nonce. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeRuntimeEnv(runtimeEnv) }} />
      </head>
      <body>
        <NextIntlClientProvider>
          {children}
          <ServiceWorkerRegistration />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
