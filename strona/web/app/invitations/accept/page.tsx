'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  acceptInvitation,
  clearAccessToken,
  getAccessToken,
  getMe,
  InvitationPreview,
  MeResponse,
  previewInvitation,
} from '../../../lib/api';

export default function AcceptInvitationPage() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const parsedToken = new URLSearchParams(window.location.search).get('token');
    if (!parsedToken) {
      setError(t('invitation.tokenMissing'));
      setLoading(false);
      return;
    }
    setToken(parsedToken);
    void loadInvitation(parsedToken);
  }, []);

  async function loadInvitation(invitationToken: string) {
    try {
      setLoading(true);
      setError(null);
      
      // Load invitation preview details
      const invitationPreview = await previewInvitation(invitationToken);
      setPreview(invitationPreview);

      // Check if user is logged in
      if (getAccessToken()) {
        try {
          const userMe = await getMe();
          setMe(userMe);
        } catch {
          // Token expired or invalid
          clearAccessToken();
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('invitation.loadFailed'));
    } finally {
      setLoading(false);
    }
  }

  async function handleAccept() {
    if (!token) return;
    setError(null);
    setAccepting(true);

    try {
      await acceptInvitation(token);
      router.push('/dashboard');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('invitation.acceptFailed'));
    } finally {
      setAccepting(false);
    }
  }

  function handleLogoutAndLogin() {
    clearAccessToken();
    const currentUrl = window.location.pathname + window.location.search;
    router.push(`/login?redirectTo=${encodeURIComponent(currentUrl)}`);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
        <div className="max-w-md w-full rounded-lg border border-slate-200 bg-white p-6 shadow-sm text-center">
          <p className="text-sm text-slate-600">{t('invitation.loading')}</p>
        </div>
      </main>
    );
  }

  if (error && !preview) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
        <div className="max-w-md w-full rounded-lg border border-slate-200 bg-white p-6 shadow-sm text-center">
          <p className="text-sm font-medium uppercase tracking-wide text-red-700">{t('invitation.errorLabel')}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">{t('invitation.invalidTitle')}</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <div className="mt-6">
            <Link className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 font-medium text-white text-sm" href="/dashboard">
              {t('invitation.goToDashboard')}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const currentUrl = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
  const isUserLoggedIn = !!me;
  const emailsMatch = me && preview && me.user.email.toLowerCase() === preview.email.toLowerCase();

  return (
    <main className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
      <section className="mx-auto max-w-md w-full rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-wide text-violet-700">{t('invitation.eyebrow')}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{t('invitation.title')}</h1>

        {preview && (
          <div className="mt-6">
            <p className="text-slate-700">
              {t.rich('invitation.invitedTo', {
                workspace: preview.workspaceName,
                role: preview.role,
                b: (chunks) => <span className="font-semibold text-slate-950">{chunks}</span>,
              })}
            </p>
            <p className="mt-2 text-xs text-slate-500">{t('invitation.sentTo', { email: preview.email })}</p>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div className="mt-8 border-t border-slate-100 pt-6">
          {!isUserLoggedIn ? (
            <div className="grid gap-4">
              <p className="text-sm text-slate-600">
                {t.rich('invitation.mustLogin', {
                  email: preview?.email ?? '',
                  b: (chunks) => <span className="font-semibold">{chunks}</span>,
                })}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Link
                  className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-center text-sm font-medium text-white"
                  href={`/login?redirectTo=${encodeURIComponent(currentUrl)}`}
                >
                  {t('invitation.login')}
                </Link>
                <Link
                  className="rounded-lg border border-slate-300 px-4 py-2 text-center text-sm font-medium text-slate-700"
                  href={`/register?redirectTo=${encodeURIComponent(currentUrl)}`}
                >
                  {t('invitation.register')}
                </Link>
              </div>
            </div>
          ) : emailsMatch ? (
            <div className="grid gap-4">
              <p className="text-sm text-slate-600">
                {t.rich('invitation.signedInAs', {
                  email: me.user.email,
                  b: (chunks) => <span className="font-semibold">{chunks}</span>,
                })}
              </p>
              <button
                className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
                disabled={accepting}
                onClick={handleAccept}
                type="button"
              >
                {accepting ? t('invitation.accepting') : t('invitation.accept')}
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              <p className="text-sm text-red-700 bg-red-50 p-3 rounded-lg">
                {t.rich('invitation.wrongAccount', {
                  current: me?.user.email ?? '',
                  invited: preview?.email ?? '',
                  b: (chunks) => <span className="font-semibold">{chunks}</span>,
                })}
              </p>
              <button
                className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 font-medium text-white"
                onClick={handleLogoutAndLogin}
                type="button"
              >
                {t('invitation.logoutAndSignIn')}
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
