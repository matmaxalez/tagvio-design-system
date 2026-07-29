'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  connectSocialAccount,
  disconnectSocialAccount,
  getMe,
  getSocialAccounts,
  getSocialAccountDiagnostics,
  getPlatformDiagnostics,
  reauthorizeSocialAccount,
  MeResponse,
  PlatformDiagnostic,
  SocialAccount,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';

// Platforms offered in the "Connect account" modal. `platform` must match the
// backend models.Platform value (also the key used in platform diagnostics);
// `connect` is the value passed to the connect endpoint (facebook/instagram both
// drive the shared "meta" OAuth flow server-side).
const CONNECTABLE_PLATFORMS: { platform: string; connect: string; label: string }[] = [
  { platform: 'youtube', connect: 'youtube', label: 'YouTube' },
  { platform: 'facebook', connect: 'facebook', label: 'Facebook' },
  { platform: 'instagram', connect: 'instagram', label: 'Instagram' },
  { platform: 'tiktok', connect: 'tiktok', label: 'TikTok' },
  { platform: 'linkedin', connect: 'linkedin', label: 'LinkedIn' },
  { platform: 'x', connect: 'x', label: 'X (Twitter)' },
  { platform: 'pinterest', connect: 'pinterest', label: 'Pinterest' },
  { platform: 'threads', connect: 'threads', label: 'Threads' },
];

export default function SocialAccountsPage() {
  const router = useRouter();
  const t = useTranslations('SocialAccounts');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const { confirm } = useDialog();

  // Maps a raw account-status enum (e.g. "needs_reauthorization") to a localized
  // label, falling back to a humanized form for any unknown value.
  const statusLabel = (status: string) => {
    const key = `statusLabels.${status}` as const;
    return t.has(key) ? t(key) : status.replace(/_/g, ' ');
  };
  const [data, setData] = useState<MeResponse | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null);
  const [diagnostics, setDiagnostics] = useState<any | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);
  const [platformDiagnostics, setPlatformDiagnostics] = useState<PlatformDiagnostic[] | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    void loadData();

    // Handle the OAuth return leg: ?success=true on success, ?error=<reason> on failure
    // (provider-denied consent, expired/invalid state, token exchange failure, etc.).
    const params = new URLSearchParams(window.location.search);
    if (params.get('success') === 'true') {
      setSuccessMessage(t('connectSuccess'));
      router.replace('/dashboard/social-accounts');
    } else if (params.get('error')) {
      const reason = params.get('error') || t('unknownError');
      setGlobalError(t('connectErrorReason', { reason }));
      router.replace('/dashboard/social-accounts');
    }
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const meData = await getMe();
      setData(meData);

      const activeWorkspace = pickActiveWorkspace(meData.workspaces);
      if (activeWorkspace) {
        const [accountsRes, platformDiag] = await Promise.all([
          getSocialAccounts(activeWorkspace.id),
          getPlatformDiagnostics(activeWorkspace.id).catch(() => null),
        ]);
        setAccounts(accountsRes.accounts);
        setPlatformDiagnostics(platformDiag);
      }
    } catch {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }

  async function handleConnect(platform: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setConnecting(true);

    try {
      const res = await connectSocialAccount(activeWorkspace.id, platform);
      // Redirect browser to OAuth consent screen
      window.location.href = res.url;
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('connectInitError'));
      setConnecting(false);
    }
  }

  async function handleDisconnect(accountId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setDisconnectingId(accountId);

    try {
      if (await confirm(t('disconnectConfirm'), { danger: true, confirmText: t('disconnect') })) {
        await disconnectSocialAccount(activeWorkspace.id, accountId);
        // Reload list
        const res = await getSocialAccounts(activeWorkspace.id);
        setAccounts(res.accounts);
        if (selectedAccount?.id === accountId) {
          setSelectedAccount(null);
        }
      }
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('disconnectError'));
    } finally {
      setDisconnectingId(null);
    }
  }

  async function handleFixConnection(accountId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setConnecting(true);

    try {
      const res = await reauthorizeSocialAccount(activeWorkspace.id, accountId);
      window.location.href = res.url;
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('reauthInitError'));
      setConnecting(false);
    }
  }

  async function handleViewDetails(account: SocialAccount) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setSelectedAccount(account);
    setDiagnostics(null);
    setLoadingDiagnostics(true);

    try {
      const diagData = await getSocialAccountDiagnostics(activeWorkspace.id, account.id);
      setDiagnostics(diagData);
    } catch (caught) {
      setDiagnostics({
        valid: false,
        message: caught instanceof Error ? caught.message : t('diagnosticsError'),
      });
    } finally {
      setLoadingDiagnostics(false);
    }
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);
  const canManage = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'admin';

  // Platform diagnostics omit platforms disabled via {PLATFORM}_PUBLISHING_MODE=off,
  // so the connect modal is filtered to that set. If diagnostics failed to load
  // (null) we show all platforms — the backend still rejects disabled ones.
  const enabledPlatforms = platformDiagnostics
    ? new Set(platformDiagnostics.map((p) => p.platform))
    : null;
  const connectablePlatforms = enabledPlatforms
    ? CONNECTABLE_PLATFORMS.filter((p) => enabledPlatforms.has(p.platform))
    : CONNECTABLE_PLATFORMS;

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600 dark:text-[#A6ADCC]">{t('loadingAccounts')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
      <div className="mx-auto grid max-w-5xl gap-6">
        
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#232A45] pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">
              {t('description')}
            </p>
          </div>
          {canManage && (
            <button
              className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105"
              onClick={() => setShowConnectModal(true)}
              type="button"
            >
              {t('connectAccount')}
            </button>
          )}
        </header>

        {/* Global Notifications */}
        {successMessage && (
          <div className="rounded-lg bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800 p-4 text-sm text-violet-800 dark:text-violet-300 flex justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="font-semibold hover:text-violet-950 dark:hover:text-violet-100">✕</button>
          </div>
        )}

        {globalError && (
          <div className="rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-4 text-sm text-red-800 dark:text-red-300 flex justify-between">
            <span>{globalError}</span>
            <button onClick={() => setGlobalError(null)} className="font-semibold hover:text-red-950 dark:hover:text-red-100">✕</button>
          </div>
        )}

        {/* main Grid */}
        <div className="grid gap-6 md:grid-cols-3">
          
          {/* Accounts List */}
          <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm md:col-span-2">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('connectedAccounts')}</h2>

            {accounts.length === 0 ? (
              <div className="mt-8 text-center p-8 border border-dashed border-slate-200 dark:border-[#232A45] rounded-lg">
                <p className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{t('emptyTitle')}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
                  {t('emptyDescription')}
                </p>
                {canManage && (
                  <button
                    className="mt-4 rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow"
                    onClick={() => setShowConnectModal(true)}
                    type="button"
                  >
                    {t('connectAccount')}
                  </button>
                )}
              </div>
            ) : (
              <ul className="mt-4 grid gap-4">
                {accounts.map((account) => {
                  const statusColors: Record<string, string> = {
                    connected: 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800',
                    needs_reauthorization: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
                    token_expired: 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
                    missing_permissions: 'bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
                  };
                  const colorClass = statusColors[account.status.toLowerCase()] || 'bg-slate-50 dark:bg-[#1C2340] text-slate-700 dark:text-[#A6ADCC] border-slate-200 dark:border-[#2A3050]';

                  return (
                    <li className="flex flex-col gap-3 rounded-lg border border-slate-200 dark:border-[#232A45] p-4 sm:flex-row sm:items-center sm:justify-between" key={account.id}>
                      <div className="flex items-center gap-3">
                        {account.avatarUrl ? (
                          <img className="h-10 w-10 rounded-full border border-slate-200 dark:border-[#2A3050]" src={account.avatarUrl} alt={account.name} />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-[#1C2340] flex items-center justify-center font-bold text-slate-500 dark:text-[#A6ADCC]">
                            {account.name[0].toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-slate-950 dark:text-[#F5F7FF]">{account.name}</p>
                            <span className="rounded-full bg-slate-100 dark:bg-[#1C2340] px-2 py-0.5 text-xs text-slate-600 dark:text-[#A6ADCC] border border-slate-200 dark:border-[#2A3050]">
                              {account.platform}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-[#A6ADCC]">
                            {t('accountMeta', { id: account.id.substring(0, 8), type: account.accountType })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${colorClass}`}>
                          {statusLabel(account.status)}
                        </span>
                        
                        <button
                          className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-1 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45]"
                          onClick={() => handleViewDetails(account)}
                          type="button"
                        >
                          {t('details')}
                        </button>

                        {account.status !== 'connected' && canManage && (
                          <button
                            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
                            onClick={() => handleFixConnection(account.id)}
                            type="button"
                            disabled={connecting}
                          >
                            {t('fix')}
                          </button>
                        )}

                        {canManage && (
                          <button
                            className="rounded-lg border border-red-200 dark:border-red-800 px-3 py-1 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-60"
                            onClick={() => handleDisconnect(account.id)}
                            type="button"
                            disabled={disconnectingId === account.id}
                          >
                            {t('disconnect')}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Details Sidebar / Drawer */}
          <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('accountDetails')}</h2>
            {selectedAccount ? (
              <div className="mt-4 grid gap-4 text-sm text-slate-700 dark:text-[#A6ADCC]">
                <div className="flex items-center gap-3 border-b border-slate-100 dark:border-[#232A45] pb-3">
                  {selectedAccount.avatarUrl && (
                    <img className="h-12 w-12 rounded-full border border-slate-200" src={selectedAccount.avatarUrl} alt={selectedAccount.name} />
                  )}
                  <div>
                    <p className="font-bold text-slate-950">{selectedAccount.name}</p>
                    <a href={selectedAccount.profileUrl} target="_blank" rel="noreferrer" className="text-xs text-violet-700 hover:underline">
                      {t('viewProfile')}
                    </a>
                  </div>
                </div>

                <div className="grid gap-2">
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('platform')}</span>
                    <span className="text-slate-900 font-medium capitalize">{selectedAccount.platform}</span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('status')}</span>
                    <span className="text-slate-900 font-medium">{statusLabel(selectedAccount.status)}</span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('lastSync')}</span>
                    <span className="text-slate-900">
                      {selectedAccount.lastSyncAt ? new Date(selectedAccount.lastSyncAt).toLocaleString(locale) : t('never')}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('connectedAt')}</span>
                    <span className="text-slate-900">
                      {new Date(selectedAccount.createdAt).toLocaleDateString(locale)}
                    </span>
                  </div>
                  {selectedAccount.tokenExpiresAt && (
                    <div>
                      <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('tokenExpiration')}</span>
                      <span className="text-slate-900">
                        {new Date(selectedAccount.tokenExpiresAt).toLocaleString(locale)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Diagnostics Status */}
                <div className="border-t border-slate-100 pt-3">
                  <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider mb-2">{t('diagnostics')}</span>
                  {loadingDiagnostics ? (
                    <p className="text-xs text-slate-500 animate-pulse">{t('runningTokenTest')}</p>
                  ) : diagnostics ? (
                    <div className={`p-3 rounded-lg border text-xs ${diagnostics.valid ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                      <p className="font-semibold">{diagnostics.valid ? t('tokenValid') : t('tokenError')}</p>
                      <p className="mt-1">{diagnostics.message || t('diagnosticsSuccess')}</p>
                      {diagnostics.scopes && (
                        <div className="mt-2 pt-2 border-t border-slate-200">
                          <p className="font-semibold text-slate-500 uppercase tracking-wide text-[10px]">{t('authorizedScopes')}</p>
                          <ul className="mt-1 list-disc list-inside font-mono text-[10px]">
                            {diagnostics.scopes.map((s: string) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">{t('noDiagnostics')}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500 italic">{t('selectAccountHint')}</p>
            )}
          </div>

        </div>

        {/* Platform Integration Status */}
        {platformDiagnostics && platformDiagnostics.length > 0 && (
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-950">{t('platformStatusTitle')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('platformStatusDescription')}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {platformDiagnostics.map((p) => (
                <div key={p.platform} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold capitalize text-slate-800">{p.platform}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        p.mode === 'live'
                          ? 'bg-violet-100 text-violet-700'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {p.mode}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-600">
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500" />
                      {t('connectedCount', { count: p.connectedAccounts })}
                    </span>
                    {p.accountsNeedingReauth > 0 && (
                      <span className="flex items-center gap-1 font-semibold text-amber-700">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {t('needReauthCount', { count: p.accountsNeedingReauth })}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Connect Account Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm sm:p-4">
          <div className="w-full h-screen sm:h-auto max-w-full sm:max-w-md rounded-none sm:rounded-xl border-0 sm:border border-slate-200 bg-white p-6 shadow-xl overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">{t('connectModalTitle')}</h3>
              <button onClick={() => setShowConnectModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <div className="mt-4 grid gap-3">
              <p className="text-sm text-slate-600">{t('connectModalHint')}</p>

              {connectablePlatforms.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                  {t('noPlatformsAvailable')}
                </p>
              ) : (
                connectablePlatforms.map((p) => (
                  <button
                    key={p.platform}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-left font-medium text-slate-950 disabled:opacity-60 disabled:cursor-not-allowed"
                    onClick={() => handleConnect(p.connect)}
                    disabled={connecting}
                  >
                    <span>{p.label}</span>
                    <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">{t('available')}</span>
                  </button>
                ))
              )}
            </div>
            
            <div className="mt-6 flex justify-end">
              <button
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => setShowConnectModal(false)}
                type="button"
              >
                {tCommon('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
}
