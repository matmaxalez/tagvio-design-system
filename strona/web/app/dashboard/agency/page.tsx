'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  getMe,
  getManagedWorkspaces,
  linkClientWorkspace,
  unlinkClientWorkspace,
  updateManagedWorkspaceBillingMode,
  getAgencyBillingSummary,
  AgencyBillingSummary,
  MeResponse,
  ManagedWorkspace,
} from '../../../lib/api';
import { pickActiveWorkspace, setActiveWorkspaceId } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';

export default function AgencyPage() {
  const router = useRouter();
  const t = useTranslations('Agency');
  const tCommon = useTranslations('Common');
  const { confirm } = useDialog();
  const [data, setData] = useState<MeResponse | null>(null);
  const [managed, setManaged] = useState<ManagedWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [linking, setLinking] = useState(false);
  const [billingSummary, setBillingSummary] = useState<AgencyBillingSummary | null>(null);

  useEffect(() => {
    void loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const me = await getMe();
      setData(me);
      const workspace = pickActiveWorkspace(me.workspaces);
      if (workspace) {
        const [managed, summary] = await Promise.all([
          getManagedWorkspaces(workspace.id),
          getAgencyBillingSummary(workspace.id).catch(() => null),
        ]);
        setManaged(managed.managedWorkspaces);
        setBillingSummary(summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('loadDataError'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace || !linkInput.trim()) return;
    setLinking(true);
    setError(null);
    try {
      await linkClientWorkspace(workspace.id, linkInput.trim());
      setSuccess(t('linkSuccess'));
      setLinkInput('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('linkError'));
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(clientWorkspaceId: string, clientName: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;
    if (!(await confirm(t('unlinkConfirm', { name: clientName }), { danger: true }))) return;
    setError(null);
    try {
      await unlinkClientWorkspace(workspace.id, clientWorkspaceId);
      setSuccess(t('unlinkSuccess', { name: clientName }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('unlinkError'));
    }
  }

  async function handleToggleBillingMode(clientWorkspaceId: string, currentMode: 'per_workspace' | 'pooled') {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;
    const newMode = currentMode === 'pooled' ? 'per_workspace' : 'pooled';
    try {
      await updateManagedWorkspaceBillingMode(workspace.id, clientWorkspaceId, newMode);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('billingModeError'));
    }
  }

  if (loading) {
    return (
      <div className="p-8">
        <p className="mx-auto max-w-6xl text-sm text-slate-600 dark:text-[#A6ADCC]">{tCommon('loading')}</p>
      </div>
    );
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);

  return (
    <div className="p-8">
      <div className="mx-auto grid max-w-6xl gap-6">
        <header className="flex flex-col gap-2 border-b border-slate-200 dark:border-[#232A45] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
          <p className="text-sm text-slate-600 dark:text-[#A6ADCC]">
            {t('subtitle')}
          </p>
        </header>

      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-4 text-sm text-red-800 dark:text-red-300 flex justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-semibold hover:text-red-950 dark:hover:text-red-100">✕</button>
        </div>
      )}

      {success && (
        <div className="rounded-lg bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800 p-4 text-sm text-violet-800 dark:text-violet-300 flex justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} className="font-semibold hover:text-violet-950 dark:hover:text-violet-100">✕</button>
        </div>
      )}

      {/* Add client workspace */}
      <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950 dark:text-[#F5F7FF] mb-3">{t('linkTitle')}</h2>
        <p className="text-sm text-slate-500 dark:text-[#A6ADCC] mb-4">
          {t.rich('linkHint', {
            name: activeWorkspace?.name ?? '',
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>
        <form onSubmit={handleLink} className="flex gap-3">
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder={t('linkPlaceholder')}
            className="flex-1 rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={!linkInput.trim() || linking}
            className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-50"
          >
            {linking ? t('linking') : t('linkButton')}
          </button>
        </form>
      </section>

      {/* Billing summary */}
      {billingSummary && (
        <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('billingSummaryTitle')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-[#232A45] text-left text-xs text-slate-500 dark:text-[#A6ADCC]">
                  <th className="pb-2 font-medium">{t('colWorkspace')}</th>
                  <th className="pb-2 font-medium text-right">{t('colAiGenerations')}</th>
                  <th className="pb-2 font-medium text-right">{t('colScheduledPosts')}</th>
                  <th className="pb-2 font-medium text-right">{t('colMembers')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-[#232A45]">
                {billingSummary.workspaces.map((ws) => (
                  <tr key={ws.workspaceId} className="text-slate-700 dark:text-[#A6ADCC]">
                    <td className="py-2 font-medium">{ws.workspaceName}</td>
                    <td className="py-2 text-right">{ws.usage.aiGenerations.used} / {ws.usage.aiGenerations.limit}</td>
                    <td className="py-2 text-right">{ws.usage.scheduledPosts.used} / {ws.usage.scheduledPosts.limit}</td>
                    <td className="py-2 text-right">{ws.usage.members.used} / {ws.usage.members.limit}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 dark:border-[#232A45] font-semibold text-slate-950 dark:text-[#F5F7FF]">
                  <td className="pt-2">{t('totalRow')}</td>
                  <td className="pt-2 text-right">{billingSummary.totals.aiGenerationsUsed}</td>
                  <td className="pt-2 text-right">{billingSummary.totals.scheduledPostsUsed}</td>
                  <td className="pt-2 text-right">{billingSummary.totals.membersTotal}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Managed workspaces list */}
      <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">
          {t('managedTitle', { count: managed.length })}
        </h2>

        {managed.length === 0 ? (
          <div className="text-center p-8 border border-dashed border-slate-200 dark:border-[#232A45] rounded-lg">
            <p className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{t('emptyTitle')}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
              {t('emptyDescription')}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {managed.map((w) => (
              <div key={w.relationId} className="rounded-lg border border-slate-200 dark:border-[#232A45] p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-950 dark:text-[#F5F7FF] text-sm">{w.clientName}</h3>
                    <p className="text-xs text-slate-400 dark:text-[#A6ADCC] font-mono mt-0.5">{w.clientWorkspaceId.slice(0, 8)}…</p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-violet-50 dark:bg-violet-900/30 px-2 py-0.5 text-xs font-medium text-violet-700 dark:text-violet-300 border border-violet-100 dark:border-violet-800">
                    {w.role}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="rounded-md bg-slate-50 dark:bg-[#1C2340] p-2 text-center">
                    <p className="text-lg font-bold text-slate-950 dark:text-[#F5F7FF]">{w.stats.postsThisWeek}</p>
                    <p className="text-xs text-slate-500 dark:text-[#A6ADCC]">{t('statPostsPerWeek')}</p>
                  </div>
                  <div className={`rounded-md p-2 text-center ${w.stats.pendingApprovals > 0 ? 'bg-amber-50 dark:bg-amber-900/30' : 'bg-slate-50 dark:bg-[#1C2340]'}`}>
                    <p className={`text-lg font-bold ${w.stats.pendingApprovals > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-950 dark:text-[#F5F7FF]'}`}>
                      {w.stats.pendingApprovals}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#A6ADCC]">{t('statPendingApprovals')}</p>
                  </div>
                  <div className={`rounded-md p-2 text-center ${w.stats.scheduledErrors > 0 ? 'bg-red-50 dark:bg-red-900/30' : 'bg-slate-50 dark:bg-[#1C2340]'}`}>
                    <p className={`text-lg font-bold ${w.stats.scheduledErrors > 0 ? 'text-red-700 dark:text-red-300' : 'text-slate-950 dark:text-[#F5F7FF]'}`}>
                      {w.stats.scheduledErrors}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#A6ADCC]">{t('statErrors')}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500 dark:text-[#A6ADCC]">{t('billingLabel')}</span>
                  <button
                    onClick={() => handleToggleBillingMode(w.clientWorkspaceId, w.billingMode)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                      w.billingMode === 'pooled'
                        ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800'
                        : 'bg-slate-50 dark:bg-[#1C2340] text-slate-600 dark:text-[#A6ADCC] border-slate-200 dark:border-[#2A3050]'
                    }`}
                  >
                    {w.billingMode === 'pooled' ? t('billingPooled') : t('billingPerWorkspace')}
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setActiveWorkspaceId(w.clientWorkspaceId);
                      router.push('/dashboard');
                    }}
                    className="flex-1 rounded border border-violet-200 dark:border-violet-800 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30"
                  >
                    {t('openWorkspace')}
                  </button>
                  <button
                    onClick={() => handleUnlink(w.clientWorkspaceId, w.clientName)}
                    className="flex-1 rounded border border-red-200 dark:border-red-800 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30"
                  >
                    {t('unlink')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
