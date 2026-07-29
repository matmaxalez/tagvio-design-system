'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useEffect, useState, Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { resetPassword } from '../../../lib/api';
import { Logo } from '../../../components/Logo';

function ResetPasswordForm() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const t = searchParams?.get('token') || '';
    setToken(t);
  }, [searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    if (!token) {
      setError(t('reset.missingToken'));
      return;
    }

    if (password.length < 8) {
      setError(t('reset.tooShort'));
      return;
    }

    if (password !== passwordConfirm) {
      setError(t('reset.mismatch'));
      return;
    }

    setIsSubmitting(true);

    try {
      await resetPassword({ token, password });
      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('reset.failed'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-[20px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-7 shadow-[0_12px_32px_rgba(11,16,32,0.12)] relative">
      <Link href="/" className="flex justify-center mb-5">
        <Logo size={32} />
      </Link>
      <h1 className="text-center text-[26px] font-bold font-display tracking-[-.02em] text-[#0B1020] dark:text-white">{t('reset.title')}</h1>
      <p className="mt-2 text-center text-sm text-[#5B6180] dark:text-[#A6ADCC]">
        {t('reset.subtitle')}
      </p>

      {success ? (
        <div className="mt-6 p-4 rounded-[12px] bg-[#DCFCE7] dark:bg-[#0E2A20] border border-[#16A34A]/20 text-sm text-[#16A34A] dark:text-[#34D399]">
          <p className="font-semibold">{t('reset.successTitle')}</p>
          <p className="mt-1">{t('reset.successBody')}</p>
        </div>
      ) : (
        <form className="mt-7 grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-1.5 text-sm font-medium text-[#0B1020] dark:text-[#F5F7FF]">
            {t('reset.newPasswordLabel')}
            <input
              className="rounded-[10px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#0E1428] px-3.5 py-2.5 text-[#0B1020] dark:text-white outline-none focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 transition-colors"
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t('reset.newPasswordPlaceholder')}
              required
              type="password"
              minLength={8}
              value={password}
              disabled={isSubmitting}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-[#0B1020] dark:text-[#F5F7FF]">
            {t('reset.confirmPasswordLabel')}
            <input
              className="rounded-[10px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#0E1428] px-3.5 py-2.5 text-[#0B1020] dark:text-white outline-none focus:border-[#A855F7] focus:ring-2 focus:ring-[#A855F7]/20 transition-colors"
              onChange={(event) => setPasswordConfirm(event.target.value)}
              placeholder={t('reset.confirmPasswordPlaceholder')}
              required
              type="password"
              minLength={8}
              value={passwordConfirm}
              disabled={isSubmitting}
            />
          </label>
          {error ? <p className="rounded-[10px] bg-[#FEE2E2] dark:bg-[#35191B] px-3.5 py-2.5 text-sm text-[#EF4444] dark:text-[#F87171]">{error}</p> : null}
          <button
            className="rounded-[10px] bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 px-4 py-2.5 font-semibold text-white shadow-[0_4px_16px_rgba(168,85,247,0.28)] transition-all disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting || !token}
            type="submit"
          >
            {isSubmitting ? t('reset.submitting') : t('reset.submit')}
          </button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-[#EEF1FA] dark:border-[#232A45] text-sm text-[#5B6180] dark:text-[#A6ADCC] flex items-center justify-between">
        <Link className="font-semibold text-[#7C3AED] dark:text-[#8B9CFF] hover:underline" href="/login">
          {t('reset.backToLogin')}
        </Link>
      </div>
    </div>
  );
}

function ResetPasswordFallback() {
  const t = useTranslations('Auth');
  return (
    <div className="mx-auto w-full max-w-md rounded-[20px] border border-[#E1E5F5] dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-7 shadow-[0_12px_32px_rgba(11,16,32,0.12)] text-center">
      <p className="text-sm font-medium text-[#8A90B5] animate-pulse">{t('reset.loadingForm')}</p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-[#F7F8FF] dark:bg-[#070B1A] flex items-center justify-center p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(480px_260px_at_15%_-10%,rgba(56,130,246,0.14),transparent),radial-gradient(480px_260px_at_85%_110%,rgba(236,72,153,0.14),transparent)]" />
      <Suspense fallback={<ResetPasswordFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
