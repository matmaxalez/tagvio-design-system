import LandingContent from './landing-content';

// Server component: read the app origin at request time so the CTA links are
// correct in the SSR HTML (no hydration mismatch, works without JS / for crawlers).
export default function HomePage() {
  const appUrl = process.env.APP_URL ?? '';
  return <LandingContent appUrl={appUrl} />;
}
