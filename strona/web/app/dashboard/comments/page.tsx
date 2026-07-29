'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  getMe,
  getSocialAccounts,
  getComments,
  syncComments,
  markCommentRead,
  replyToCommentApi,
  suggestCommentReply,
  MeResponse,
  SocialAccount,
  Comment,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useTranslations, useLocale } from 'next-intl';

const STATUS_TABS = ['', 'unread', 'read', 'replied'];

export default function CommentsPage() {
  const router = useRouter();
  const t = useTranslations('Comments');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [data, setData] = useState<MeResponse | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [suggestingReplyId, setSuggestingReplyId] = useState<string | null>(null);

  useEffect(() => {
    void loadInitialData();
  }, []);

  async function loadInitialData() {
    try {
      setLoading(true);
      const meData = await getMe();
      setData(meData);

      const activeWorkspace = pickActiveWorkspace(meData.workspaces);
      if (activeWorkspace) {
        const accountsRes = await getSocialAccounts(activeWorkspace.id);
        setAccounts(accountsRes.accounts.filter((a) => a.platform === 'youtube' && a.status === 'connected'));

        const commentsRes = await getComments(activeWorkspace.id);
        setComments(commentsRes.comments);
      }
    } catch {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }

  async function refreshComments() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    const res = await getComments(activeWorkspace.id, statusFilter ? { status: statusFilter } : undefined);
    setComments(res.comments);
  }

  async function handleSync(socialAccountId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSyncing(true);

    try {
      const res = await syncComments(activeWorkspace.id, socialAccountId);
      setSuccessMessage(
        t('syncSuccess', { count: res.synced }) +
          (res.errors.length > 0 ? ' ' + t('syncErrors', { count: res.errors.length }) : ''),
      );
      await refreshComments();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('syncError'));
    } finally {
      setSyncing(false);
    }
  }

  async function handleOpenComment(comment: Comment) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setReplyingId(comment.id);
    setReplyText(comment.replyText || '');

    if (comment.status === 'unread') {
      try {
        await markCommentRead(activeWorkspace.id, comment.id);
        await refreshComments();
      } catch {
        // non-critical, ignore
      }
    }
  }

  async function handleSuggestReply(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSuggestingReplyId(id);

    try {
      const res = await suggestCommentReply(activeWorkspace.id, id);
      setReplyText(res.suggestion);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('suggestError'));
    } finally {
      setSuggestingReplyId(null);
    }
  }

  async function handleSendReply(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !replyText.trim()) return;

    setGlobalError(null);
    setSendingReply(true);

    try {
      await replyToCommentApi(activeWorkspace.id, id, replyText.trim());
      setSuccessMessage(t('replySent'));
      setReplyingId(null);
      setReplyText('');
      await refreshComments();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('replyError'));
    } finally {
      setSendingReply(false);
    }
  }

  useEffect(() => {
    void refreshComments();
  }, [statusFilter]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600 dark:text-[#A6ADCC]">{tCommon('loading')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
      <div className="mx-auto grid max-w-5xl gap-6">
        <header className="border-b border-slate-200 dark:border-[#232A45] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">
            {t('subtitle')}
          </p>
        </header>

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

        <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('connectedAccountsTitle')}</h2>

          {accounts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#A6ADCC]">
              {t('noAccounts')}
            </p>
          ) : (
            <ul className="grid gap-2">
              {accounts.map((account) => (
                <li key={account.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-[#232A45] p-3">
                  <span className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{account.name}</span>
                  <button
                    onClick={() => handleSync(account.id)}
                    disabled={syncing}
                    className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-1 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45] disabled:opacity-60"
                  >
                    {syncing ? t('syncing') : t('sync')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab || 'all'}
                onClick={() => setStatusFilter(tab)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  statusFilter === tab
                    ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white'
                    : 'border border-slate-300 dark:border-[#2A3050] text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45]'
                }`}
              >
                {t(`tabs.${tab || 'all'}`)}
              </button>
            ))}
          </div>

          {comments.length === 0 ? (
            <div className="text-center p-8 border border-dashed border-slate-200 dark:border-[#232A45] rounded-lg">
              <p className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{t('emptyTitle')}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">{t('emptyHint')}</p>
            </div>
          ) : (
            <ul className="grid gap-3">
              {comments.map((comment) => (
                <li key={comment.id} className="rounded-lg border border-slate-200 dark:border-[#232A45] p-4">
                  <div
                    className="flex items-start gap-3 cursor-pointer"
                    onClick={() => handleOpenComment(comment)}
                  >
                    {comment.authorAvatarUrl ? (
                      <img className="h-9 w-9 rounded-full" src={comment.authorAvatarUrl} alt={comment.authorName} />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-slate-100 dark:bg-[#1C2340] flex items-center justify-center font-bold text-slate-500 dark:text-[#A6ADCC] text-sm">
                        {comment.authorName[0]?.toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-slate-950 dark:text-[#F5F7FF]">{comment.authorName}</p>
                        <span className="rounded-full bg-slate-100 dark:bg-[#1C2340] px-2 py-0.5 text-[10px] text-slate-600 dark:text-[#A6ADCC] capitalize">
                          {comment.platform}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            comment.status === 'unread'
                              ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                              : comment.status === 'replied'
                                ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300'
                                : 'bg-slate-100 dark:bg-[#1C2340] text-slate-600 dark:text-[#A6ADCC]'
                          }`}
                        >
                          {t(`tabs.${comment.status}`)}
                        </span>
                        {comment.sentimentLabel && (
                          <span
                            title={t('sentimentTitle', { sentiment: t(`sentiment.${comment.sentimentLabel}`) })}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              comment.sentimentLabel === 'positive'
                                ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                                : comment.sentimentLabel === 'negative'
                                  ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                  : 'bg-slate-100 dark:bg-[#1C2340] text-slate-500 dark:text-[#A6ADCC]'
                            }`}
                          >
                            {comment.sentimentLabel === 'positive' ? '🙂' : comment.sentimentLabel === 'negative' ? '🙁' : '😐'}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-[#A6ADCC] mt-1">{comment.text}</p>
                      <p className="text-[10px] text-slate-400 dark:text-[#A6ADCC] mt-1">
                        {new Date(comment.publishedAt).toLocaleString(locale)}
                      </p>
                    </div>
                  </div>

                  {comment.status === 'replied' && comment.replyText && replyingId !== comment.id && (
                    <div className="mt-3 ml-12 rounded-lg bg-slate-50 dark:bg-[#1C2340] p-3 text-xs text-slate-600 dark:text-[#A6ADCC]">
                      <span className="font-semibold text-slate-700 dark:text-[#A6ADCC]">{t('yourReply')} </span>
                      {comment.replyText}
                    </div>
                  )}

                  {replyingId === comment.id && (
                    <div className="mt-3 ml-12 grid gap-2">
                      <textarea
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={t('replyPlaceholder')}
                        rows={3}
                        className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] p-2 text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSendReply(comment.id)}
                          disabled={sendingReply || !replyText.trim()}
                          className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                        >
                          {sendingReply ? t('sending') : t('sendReply')}
                        </button>
                        <button
                          onClick={() => handleSuggestReply(comment.id)}
                          disabled={suggestingReplyId === comment.id}
                          className="rounded-lg border border-violet-200 dark:border-violet-800 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30 disabled:opacity-60"
                        >
                          {suggestingReplyId === comment.id ? t('generating') : t('suggestReply')}
                        </button>
                        <button
                          onClick={() => { setReplyingId(null); setReplyText(''); }}
                          className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45]"
                        >
                          {tCommon('cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
