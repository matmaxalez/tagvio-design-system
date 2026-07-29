'use client';

import { useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  approveContent,
  ContentItem,
  getApprovalHistory,
  getMe,
  getPendingApprovals,
  MeResponse,
  PostApproval,
  quickScheduleContent,
  rejectContent,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';

function ApprovalTypeBadge({ type }: { type?: string }) {
  const t = useTranslations('Approvals');
  if (type === 'client') {
    return (
      <span className="rounded-full bg-violet-100 dark:bg-violet-900/40 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
        {t('badgeClient')}
      </span>
    );
  }
  if (type === 'client_comment') {
    return (
      <span className="rounded-full bg-blue-100 dark:bg-blue-900/40 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
        {t('badgeClientComment')}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-slate-100 dark:bg-[#1C2340] px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-[#A6ADCC]">
      {t('badgeManager')}
    </span>
  );
}

function ApprovalHistoryPanel({
  workspaceId,
  itemId,
}: {
  workspaceId: string;
  itemId: string;
}) {
  const t = useTranslations('Approvals');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [approvals, setApprovals] = useState<PostApproval[] | null>(null);
  const [open, setOpen] = useState(false);

  async function load() {
    if (approvals !== null) return;
    const res = await getApprovalHistory(workspaceId, itemId);
    setApprovals(res.approvals);
  }

  function toggle() {
    setOpen((v) => !v);
    if (!open) void load();
  }

  return (
    <div className="mt-3 border-t border-slate-100 dark:border-[#232A45] pt-3">
      <button
        type="button"
        className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
        onClick={toggle}
      >
        {open ? t('hideHistory') : t('showHistory')}
      </button>

      {open && (
        <div className="mt-2 grid gap-2">
          {approvals === null ? (
            <p className="text-xs text-slate-500 dark:text-[#A6ADCC]">{tCommon('loading')}</p>
          ) : approvals.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-[#A6ADCC]">{t('noHistory')}</p>
          ) : (
            approvals.map((a) => (
              <div key={a.id} className="flex gap-2 rounded-lg border border-slate-100 dark:border-[#232A45] bg-slate-50 dark:bg-[#1C2340] p-2 text-xs">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-semibold ${
                        a.status === 'approved'
                          ? 'text-violet-700 dark:text-violet-300'
                          : a.status === 'rejected'
                          ? 'text-red-700 dark:text-red-300'
                          : a.status === 'commented'
                          ? 'text-blue-600 dark:text-blue-300'
                          : 'text-slate-600 dark:text-[#A6ADCC]'
                      }`}
                    >
                      {a.status}
                    </span>
                    <ApprovalTypeBadge type={a.approvalType} />
                    <span className="text-slate-400 dark:text-[#A6ADCC]">
                      {a.clientName
                        ? a.clientName
                        : a.reviewer
                        ? a.reviewer.name
                        : t('unknown')}
                    </span>
                    <span className="ml-auto text-slate-400 dark:text-[#A6ADCC]">
                      {new Date(a.createdAt).toLocaleString(locale)}
                    </span>
                  </div>
                  {a.comment && (
                    <p className="mt-1 text-slate-600 dark:text-[#A6ADCC] italic">"{a.comment}"</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function ApprovalsPage() {
  const t = useTranslations('Approvals');
  const locale = useLocale();
  const [data, setData] = useState<MeResponse | null>(null);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    setError(null);
    setLoading(true);

    try {
      const me = await getMe();
      setData(me);

      const workspace = pickActiveWorkspace(me.workspaces);
      if (!workspace) {
        setItems([]);
        return;
      }

      const res = await getPendingApprovals(workspace.id);
      setItems(res.content);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('loadError'));
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(id: string, decision: 'approve' | 'reject') {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setBusyId(id);
    setError(null);
    setSuccess(null);

    try {
      const comment = comments[id]?.trim();
      if (decision === 'approve') {
        await approveContent(workspace.id, id, comment);
        setSuccess(t('approvedMessage'));
      } else {
        await rejectContent(workspace.id, id, comment);
        setSuccess(t('rejectedMessage'));
      }

      setItems((current) => current.filter((item) => item.id !== id));
      setComments((current) => ({ ...current, [id]: '' }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('decisionError'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickSchedule(id: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setBusyId(id);
    setError(null);
    setSuccess(null);

    try {
      await quickScheduleContent(workspace.id, id, { action: 'queue' });
      setSuccess(t('queuedMessage'));
      setItems((current) => current.filter((item) => item.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('scheduleError'));
    } finally {
      setBusyId(null);
    }
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="text-sm text-slate-600 dark:text-[#A6ADCC]">{t('loading')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
      <div className="mx-auto grid max-w-6xl gap-6">
        <header className="flex flex-col gap-2 border-b border-slate-200 dark:border-[#232A45] pb-6">
          <p className="text-xs font-semibold uppercase tracking-[.12em] text-violet-600 dark:text-violet-400">
            {activeWorkspace?.name || t('workspaceFallback')}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
          <p className="text-sm text-slate-600 dark:text-[#A6ADCC]">
            {t('subtitle')}
          </p>
        </header>

        {success && (
          <div className="rounded-lg border border-violet-200 dark:border-violet-900/40 bg-violet-50 dark:bg-violet-900/30 p-4 text-sm font-medium text-violet-800 dark:text-violet-300">
            {success}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-900/30 p-4 text-sm font-medium text-red-800 dark:text-red-300">
            {error}
          </div>
        )}

        {items.length === 0 ? (
          <section className="rounded-lg border border-dashed border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-10 text-center">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('emptyTitle')}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">{t('emptyDescription')}</p>
          </section>
        ) : (
          <section className="grid gap-4">
            {items.map((item) => {
              const isReadyToSchedule = item.status === 'ready_to_schedule';
              const lastRejectionComment = item.approvals
                ?.filter((a) => a.status === 'rejected')
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
                ?.comment;

              return (
                <article key={item.id} className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                  <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
                    <div className="grid gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{item.title}</h2>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                            isReadyToSchedule
                              ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
                              : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                          }`}>
                            {item.status.replace(/_/g, ' ')}
                          </span>

                          {/* Show type badges from the most recent approval */}
                          {item.approvals && item.approvals.length > 0 && (
                            <ApprovalTypeBadge type={item.approvals[0].approvalType} />
                          )}
                        </div>
                        {item.description && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">{item.description}</p>
                        )}
                        <p className="mt-2 text-xs text-slate-400 dark:text-[#A6ADCC]">
                          {t('createdBy', { name: item.creator?.name || t('unknown') })} / {new Date(item.updatedAt).toLocaleString(locale)}
                        </p>

                        {lastRejectionComment && (
                          <div className="mt-2 rounded-lg border border-red-100 dark:border-red-900/40 bg-red-50 dark:bg-red-900/30 p-2 text-xs text-red-700 dark:text-red-300">
                            <span className="font-semibold">{t('lastRejectionNote')}</span>
                            {lastRejectionComment}
                          </div>
                        )}
                      </div>

                      <div className="grid gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-[.08em] text-slate-500 dark:text-[#A6ADCC]">{t('platformVariants')}</h3>
                        <div className="grid gap-2 md:grid-cols-2">
                          {item.variants.map((variant) => (
                            <div key={variant.id} className="rounded-lg border border-slate-100 dark:border-[#232A45] bg-slate-50 dark:bg-[#1C2340] p-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 dark:text-[#F5F7FF]">
                                  {variant.socialAccount?.name || variant.platform}
                                </span>
                                <span className="rounded bg-white dark:bg-[#2A3050] px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:text-[#A6ADCC]">
                                  {variant.platform}
                                </span>
                              </div>
                              <p className="mt-2 line-clamp-3 text-xs text-slate-600 dark:text-[#A6ADCC]">
                                {variant.platform === 'youtube'
                                  ? variant.title || variant.description || t('noYoutubeText')
                                  : variant.caption || t('noCaption')}
                              </p>
                              <span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                variant.validationStatus === 'valid'
                                  ? 'bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300'
                                  : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                              }`}>
                                {variant.validationStatus}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {activeWorkspace && (
                        <ApprovalHistoryPanel workspaceId={activeWorkspace.id} itemId={item.id} />
                      )}
                    </div>

                    <div className="grid content-start gap-3">
                      {isReadyToSchedule ? (
                        <>
                          <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                            {t('readyMessage')}
                          </p>
                          <button
                            className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                            disabled={busyId === item.id}
                            onClick={() => handleQuickSchedule(item.id)}
                          >
                            {busyId === item.id ? t('addingToQueue') : t('addToQueue')}
                          </button>
                        </>
                      ) : (
                        <>
                          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC]">
                            {t('reviewComment')}
                            <textarea
                              rows={5}
                              className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-2 text-sm font-normal text-slate-900 dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                              placeholder={t('reviewCommentPlaceholder')}
                              value={comments[item.id] || ''}
                              onChange={(event) => setComments((current) => ({ ...current, [item.id]: event.target.value }))}
                            />
                          </label>

                          <button
                            className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                            disabled={busyId === item.id}
                            onClick={() => handleDecision(item.id, 'approve')}
                          >
                            {busyId === item.id ? t('saving') : t('approve')}
                          </button>

                          <button
                            className="rounded-lg border border-red-200 dark:border-red-900/40 bg-white dark:bg-[#151A2B] px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-300 disabled:opacity-60"
                            disabled={busyId === item.id}
                            onClick={() => handleDecision(item.id, 'reject')}
                          >
                            {t('reject')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
