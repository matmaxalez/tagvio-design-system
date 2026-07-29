'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { login, setAccessToken } from '../../lib/api';
import { TwoFactorVerify } from '../../components/TwoFactorVerify';
import { Logo } from '../../components/Logo';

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
      <main className="min-h-screen bg-[#F7F8FF] dark:bg-[#070B1A] p-8 flex items-center justify-center relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(480px_260px_at_15%_-10%,rgba(56,130,246,0.14),transparent),radial-gradient(480px_260px_at_85%_110%,rgba(236,72,153,0.14),transparent)]" />
        <section className="w-full max-w-md rounded-[20px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-7 shadow-[0_12px_32px_rgba(11,16,32,0.12)] relative">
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
    <main className="min-h-screen bg-[#F7F8FF] dark:bg-[#070B1A] p-8 flex items-center justify-center relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(480px_260px_at_15%_-10%,rgba(56,130,246,0.14),transparent),radial-gradient(480px_260px_at_85%_110%,rgba(236,72,153,0.14),transparent)]" />
      <section className="w-full max-w-md rounded-[20px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-7 shadow-[0_12px_32px_rgba(11,16,32,0.12)] relative">
        <Link href="/" className="flex justify-center mb-5">
          <Logo size={32} />
        </Link>
        <h1 className="text-center text-[26px] font-bold font-display tracking-[-.02em] text-[#0B1020] dark:text-white">{t('login.title')}</h1>
        <p className="mt-2 text-center text-sm text-[#5B6180] dark:text-[#A6ADCC]">{t('login.subtitle')}</p>

        <form className="mt-7 grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-1.5 text-sm font-medium text-[#0B1020] dark:text-[#F5F7FF]">
            {t('login.emailLabel')}
            <input
              className="rounded-[10px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#0E1428] px-3.5 py-2.5 text-[#0B1020] dark:text-white outline-none focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 transition-colors"
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('login.emailPlaceholder')}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-[#0B1020] dark:text-[#F5F7FF]">
            {t('login.passwordLabel')}
            <input
              className="rounded-[10px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#0E1428] px-3.5 py-2.5 text-[#0B1020] dark:text-white outline-none focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 transition-colors"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t('login.passwordPlaceholder')}
              required
              type="password"
              value={password}
            />
          </label>
          {error ? <p className="rounded-[10px] bg-[#FEE2E2] dark:bg-[#35191B] px-3.5 py-2.5 text-sm text-[#EF4444] dark:text-[#F87171]">{error}</p> : null}
          <button
            className="rounded-[10px] bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 px-4 py-2.5 font-semibold text-white shadow-[0_4px_16px_rgba(168,85,247,0.28)] transition-all disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? t('login.submitting') : t('login.submit')}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#5B6180] dark:text-[#A6ADCC]">
          {t('login.noAccount')}{' '}
          <Link className="font-semibold text-[#7C3AED] dark:text-[#8B9CFF]" href={`/register${searchString}`}>
            {t('login.registerLink')}
          </Link>
        </p>
      </section>
    </main>
  );
}
