'use client';

import { useTranslations, useLocale } from 'next-intl';
import { FormEvent, useEffect, useState } from 'react';
import {
  addPublicComment,
  approvePublicContent,
  ContentItem,
  getPublicCalendar,
  PublicCalendarResponse,
  rejectPublicContent,
  ScheduledPost,
} from '../../../lib/api';

export default function PublicCalendarPage() {
  const t = useTranslations('Shared');
  const tCommon = useTranslations('Common');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [data, setData] = useState<PublicCalendarResponse | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token') || '';
    setToken(urlToken);
    if (urlToken) {
      void load(urlToken);
    } else {
      setLoading(false);
      setError(t('calendar.missingToken'));
    }
  }, []);

  async function load(nextToken = token, nextPassword = password) {
    setLoading(true);
    setError(null);

    try {
      const res = await getPublicCalendar(nextToken, nextPassword || undefined);
      setData(res);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('calendar.loadError'));
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    await load(token, password);
  }

  async function handleDecision(item: ContentItem, decision: 'approve' | 'reject') {
    setBusyId(item.id);
    setError(null);
    setSuccess(null);

    try {
      const comment = comments[item.id]?.trim();
      if (decision === 'approve') {
        await approvePublicContent(token, item.id, comment, password || undefined);
        setSuccess(t('calendar.postApproved'));
      } else {
        await rejectPublicContent(token, item.id, comment, password || undefined);
        setSuccess(t('calendar.postRejected'));
      }
      await load(token, password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('calendar.decisionFailed'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleComment(itemId: string) {
    const clientName = clientNames[itemId]?.trim();
    const comment = comments[itemId]?.trim();

    if (!clientName || !comment) {
      setError(t('calendar.nameAndCommentRequired'));
      return;
    }

    setBusyId(itemId);
    setError(null);
    setSuccess(null);

    try {
      await addPublicComment(token, itemId, {
        clientName,
        comment,
        password: password || undefined,
      });
      setSuccess(t('calendar.commentSubmitted'));
      setComments((c) => ({ ...c, [itemId]: '' }));
      setClientNames((c) => ({ ...c, [itemId]: '' }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('calendar.commentFailed'));
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-8">
        <p className="text-sm text-slate-600">{t('calendar.loading')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto grid max-w-5xl gap-6">
        <header className="border-b border-slate-200 pb-5">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-violet-600">
            {data?.share.workspaceName || t('calendar.defaultWorkspace')}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            {data?.share.name || t('calendar.defaultShareName')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t('calendar.intro')}</p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
            <form onSubmit={handlePasswordSubmit} className="mt-3 flex max-w-md gap-2">
              <input
                className="flex-1 rounded-lg border border-red-200 px-3 py-2 text-sm text-slate-900"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                placeholder={t('calendar.passwordPlaceholder')}
              />
              <button className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white">
                {tCommon('retry')}
              </button>
            </form>
          </div>
        )}

        {success && (
          <div className="rounded-lg border border-violet-200 bg-violet-50 p-4 text-sm font-medium text-violet-800">
            {success}
          </div>
        )}

        {data && (
          <>
            <section className="grid gap-3">
              <h2 className="text-lg font-semibold text-slate-950">{t('calendar.scheduledPosts')}</h2>
              {data.posts.length === 0 ? (
                <EmptyState text={t('calendar.noScheduledPosts')} />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {data.posts.map((post) => (
                    <ScheduledPostCard key={post.id} post={post} />
                  ))}
                </div>
              )}
            </section>

            <section className="grid gap-3">
              <h2 className="text-lg font-semibold text-slate-950">{t('calendar.waitingApproval')}</h2>
              {data.pendingApprovals.length === 0 ? (
                <EmptyState text={t('calendar.noPendingApprovals')} />
              ) : (
                <div className="grid gap-4">
                  {data.pendingApprovals.map((item) => (
                    <article key={item.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
                        <div>
                          <h3 className="text-base font-semibold text-slate-950">{item.title}</h3>
                          {item.description && <p className="mt-1 text-sm text-slate-600">{item.description}</p>}
                          <div className="mt-3 grid gap-2 md:grid-cols-2">
                            {item.variants.map((variant) => (
                              <div key={variant.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                                <p className="text-xs font-semibold uppercase text-slate-500">{variant.platform}</p>
                                <p className="mt-1 line-clamp-3 text-xs text-slate-700">
                                  {variant.caption || variant.title || variant.description || t('calendar.noPreviewText')}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="grid content-start gap-2">
                          <textarea
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            rows={3}
                            placeholder={t('calendar.commentPlaceholder')}
                            value={comments[item.id] || ''}
                            onChange={(event) => setComments((current) => ({ ...current, [item.id]: event.target.value }))}
                          />
                          <button
                            className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                            disabled={busyId === item.id}
                            onClick={() => handleDecision(item, 'approve')}
                          >
                            {t('calendar.approve')}
                          </button>
                          <button
                            className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-60"
                            disabled={busyId === item.id}
                            onClick={() => handleDecision(item, 'reject')}
                          >
                            {t('calendar.reject')}
                          </button>
                        </div>
                      </div>

                      {/* Leave a comment without changing approval status */}
                      <div className="mt-4 border-t border-slate-100 pt-4">
                        <p className="mb-2 text-xs font-semibold text-slate-700">{t('calendar.leaveCommentTitle')}</p>
                        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                          <input
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            placeholder={t('calendar.yourNamePlaceholder')}
                            value={clientNames[item.id] || ''}
                            onChange={(event) =>
                              setClientNames((current) => ({ ...current, [item.id]: event.target.value }))
                            }
                          />
                          <input
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            placeholder={t('calendar.yourCommentPlaceholder')}
                            value={comments[item.id] || ''}
                            onChange={(event) =>
                              setComments((current) => ({ ...current, [item.id]: event.target.value }))
                            }
                          />
                          <button
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
                            disabled={busyId === item.id}
                            onClick={() => handleComment(item.id)}
                          >
                            {t('calendar.send')}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
      {text}
    </div>
  );
}

function ScheduledPostCard({ post }: { post: ScheduledPost }) {
  const t = useTranslations('Shared');
  const locale = useLocale();
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-950">{post.contentItem?.title || t('calendar.untitledPost')}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {post.socialAccount?.name || post.platform} / {new Date(post.scheduledAt).toLocaleString(locale)}
          </p>
        </div>
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-700">
          {post.status}
        </span>
      </div>
      <p className="mt-3 line-clamp-3 text-xs text-slate-600">
        {post.platformVariant?.caption || post.platformVariant?.title || t('calendar.noPreviewText')}
      </p>
    </article>
  );
}
