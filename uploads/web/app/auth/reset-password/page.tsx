'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useEffect, useState, Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { resetPassword } from '../../../lib/api';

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
    <div className="mx-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700">{t('reset.brand')}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{t('reset.title')}</h1>
      <p className="mt-2 text-sm text-slate-600">
        {t('reset.subtitle')}
      </p>

      {success ? (
        <div className="mt-6 p-4 rounded-lg bg-green-50 border border-green-100 text-sm text-green-800">
          <p className="font-semibold">{t('reset.successTitle')}</p>
          <p className="mt-1">{t('reset.successBody')}</p>
        </div>
      ) : (
        <form className="mt-6 grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            {t('reset.newPasswordLabel')}
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 focus:ring-2 focus:ring-teal-700 focus:outline-none"
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t('reset.newPasswordPlaceholder')}
              required
              type="password"
              minLength={8}
              value={password}
              disabled={isSubmitting}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            {t('reset.confirmPasswordLabel')}
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 focus:ring-2 focus:ring-teal-700 focus:outline-none"
              onChange={(event) => setPasswordConfirm(event.target.value)}
              placeholder={t('reset.confirmPasswordPlaceholder')}
              required
              type="password"
              minLength={8}
              value={passwordConfirm}
              disabled={isSubmitting}
            />
          </label>
          {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <button
            className="rounded-lg bg-slate-950 px-4 py-2 font-medium text-white hover:bg-slate-900 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting || !token}
            type="submit"
          >
            {isSubmitting ? t('reset.submitting') : t('reset.submit')}
          </button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-slate-100 text-sm text-slate-600 flex items-center justify-between">
        <Link className="font-medium text-teal-700 hover:underline" href="/login">
          {t('reset.backToLogin')}
        </Link>
      </div>
    </div>
  );
}

function ResetPasswordFallback() {
  const t = useTranslations('Auth');
  return (
    <div className="mx-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm text-center">
      <p className="text-sm font-medium text-slate-500 animate-pulse">{t('reset.loadingForm')}</p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
      <Suspense fallback={<ResetPasswordFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
