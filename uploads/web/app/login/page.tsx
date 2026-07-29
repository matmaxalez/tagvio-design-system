'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { login, setAccessToken } from '../../lib/api';
import { TwoFactorVerify } from '../../components/TwoFactorVerify';

export default function LoginPage() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [searchString, setSearchString] = useState('');
  const [preAuthToken, setPreAuthToken] = useState<string | null>(null);

  useEffect(() => {
    setSearchString(window.location.search);
  }, []);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await login({ email, password });
      if (response.requiresTwoFactor && response.preAuthToken) {
        setPreAuthToken(response.preAuthToken);
      } else if (response.accessToken) {
        setAccessToken(response.accessToken);
        const redirectTo = new URLSearchParams(window.location.search).get('redirectTo') || '/dashboard';
        router.push(redirectTo);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('login.failed'));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleTwoFactorSuccess(data: { accessToken: string; refreshToken?: string }) {
    setAccessToken(data.accessToken);
    const redirectTo = new URLSearchParams(window.location.search).get('redirectTo') || '/dashboard';
    router.push(redirectTo);
  }

  if (preAuthToken) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
        <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <TwoFactorVerify
            preAuthToken={preAuthToken}
            onSuccess={handleTwoFactorSuccess}
            onBack={() => setPreAuthToken(null)}
          />
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <section className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-wide text-teal-700">{t('login.brand')}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{t('login.title')}</h1>
        <p className="mt-2 text-sm text-slate-600">{t('login.subtitle')}</p>

        <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            {t('login.emailLabel')}
            <input
              className="rounded-lg border border-slate-300 px-3 py-2"
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('login.emailPlaceholder')}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            {t('login.passwordLabel')}
            <input
              className="rounded-lg border border-slate-300 px-3 py-2"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t('login.passwordPlaceholder')}
              required
              type="password"
              value={password}
            />
          </label>
          {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <button
            className="rounded-lg bg-slate-950 px-4 py-2 font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? t('login.submitting') : t('login.submit')}
          </button>
        </form>

        <p className="mt-4 text-sm text-slate-600">
          {t('login.noAccount')}{' '}
          <Link className="font-medium text-teal-700" href={`/register${searchString}`}>
            {t('login.registerLink')}
          </Link>
        </p>
      </section>
    </main>
  );
}
