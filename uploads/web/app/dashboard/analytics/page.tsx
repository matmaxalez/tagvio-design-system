'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import {
  getMe,
  getAnalytics,
  syncSocialAccountMetrics,
  getSocialAccountHistory,
  getEngagementAnalytics,
  getBestTimeToPost,
  getSocialListening,
  getReports,
  generateReport,
  MeResponse,
  AnalyticsData,
  EngagementAnalytics,
  BestTimeToPost,
  SocialListeningSummary,
  ReportRun,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';

export default function AnalyticsPage() {
  const router = useRouter();
  const t = useTranslations('Analytics');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const weekdays = [
    t('weekdays.sunday'),
    t('weekdays.monday'),
    t('weekdays.tuesday'),
    t('weekdays.wednesday'),
    t('weekdays.thursday'),
    t('weekdays.friday'),
    t('weekdays.saturday'),
  ];
  const [me, setMe] = useState<MeResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [period, setPeriod] = useState<string>('30d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null);
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null);
  const [historyByAccount, setHistoryByAccount] = useState<Record<string, { date: string; followers: number }[]>>({});
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'best-time' | 'social-listening' | 'reports'>('overview');
  const [engagement, setEngagement] = useState<EngagementAnalytics | null>(null);
  const [bestTime, setBestTime] = useState<BestTimeToPost | null>(null);
  const [listening, setListening] = useState<SocialListeningSummary | null>(null);
  const [reports, setReports] = useState<ReportRun[]>([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [tabError, setTabError] = useState<string | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  useEffect(() => {
    void loadMe();
  }, []);

  useEffect(() => {
    if (pickActiveWorkspace(me?.workspaces)) {
      void fetchAnalytics();
    }
  }, [me, period]);

  useEffect(() => {
    if (pickActiveWorkspace(me?.workspaces)) {
      void fetchTabData();
    }
  }, [me, activeTab, period]);

  async function fetchTabData() {
    const workspace = pickActiveWorkspace(me?.workspaces);
    if (!workspace) return;

    setTabLoading(true);
    setTabError(null);
    try {
      if (activeTab === 'best-time') {
        setBestTime(await getBestTimeToPost(workspace.id));
      } else if (activeTab === 'social-listening') {
        setListening(await getSocialListening(workspace.id));
      } else if (activeTab === 'reports') {
        const res = await getReports(workspace.id);
        setReports(res.reports);
      } else if (activeTab === 'overview') {
        setEngagement(await getEngagementAnalytics(workspace.id, period));
      }
    } catch (caught) {
      setTabError(caught instanceof Error ? caught.message : t('errLoadData'));
    } finally {
      setTabLoading(false);
    }
  }

  async function handleGenerateReport() {
    const workspace = pickActiveWorkspace(me?.workspaces);
    if (!workspace) return;

    setGeneratingReport(true);
    setTabError(null);
    try {
      await generateReport(workspace.id);
      const res = await getReports(workspace.id);
      setReports(res.reports);
    } catch (caught) {
      setTabError(caught instanceof Error ? caught.message : t('errGenerateReport'));
    } finally {
      setGeneratingReport(false);
    }
  }

  async function loadMe() {
    try {
      const res = await getMe();
      setMe(res);
    } catch {
      router.push('/login');
    }
  }

  async function fetchAnalytics() {
    const workspace = pickActiveWorkspace(me?.workspaces);
    if (!workspace) return;

    try {
      setLoading(true);
      setError(null);
      const data = await getAnalytics(workspace.id, period);
      setAnalytics(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('errLoadStats'));
    } finally {
      setLoading(false);
    }
  }

  if (loading && !analytics) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#5A6072] dark:text-slate-300 animate-pulse">{t('loading')}</p>
      </div>
    );
  }

  const workspace = pickActiveWorkspace(me?.workspaces);
  if (!workspace) {
    return (
      <div className="p-8">
        <div className="max-w-md mx-auto text-center py-12">
          <h2 className="text-xl font-bold text-[#16181D] dark:text-slate-100">{t('noWorkspaceTitle')}</h2>
          <p className="text-sm text-[#5A6072] dark:text-slate-300 mt-2">{t('noWorkspaceDescription')}</p>
        </div>
      </div>
    );
  }

  const totals = analytics?.totals || { published: 0, failed: 0, scheduled: 0, drafts: 0 };
  const byPlatform = analytics?.by_platform || {};
  const byDay = analytics?.by_day || [];
  const topContent = analytics?.top_content || [];
  const accounts = analytics?.accounts || [];

  async function handleSyncMetrics(accountId: string) {
    const workspace = pickActiveWorkspace(me?.workspaces);
    if (!workspace) return;

    setSyncingAccountId(accountId);
    try {
      await syncSocialAccountMetrics(workspace.id, accountId);
      await fetchAnalytics();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('errSyncMetrics'));
    } finally {
      setSyncingAccountId(null);
    }
  }

  async function handleToggleHistory(accountId: string) {
    const workspace = pickActiveWorkspace(me?.workspaces);
    if (!workspace) return;

    if (expandedAccountId === accountId) {
      setExpandedAccountId(null);
      return;
    }

    setExpandedAccountId(accountId);

    if (historyByAccount[accountId]) {
      return;
    }

    setLoadingHistoryId(accountId);
    try {
      const data = await getSocialAccountHistory(workspace.id, accountId);
      setHistoryByAccount((prev) => ({ ...prev, [accountId]: data.history }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('errLoadHistory'));
    } finally {
      setLoadingHistoryId(null);
    }
  }

  // Calculate SVG Chart metrics
  const maxVal = Math.max(...byDay.map(d => d.published + d.failed), 5); // min 5 height
  const chartHeight = 160;
  const chartWidth = 720;
  const barWidth = Math.max(chartWidth / (byDay.length || 1) - 6, 4);

  return (
    <div className="p-8">
      <div className="mx-auto max-w-6xl grid gap-6">
        
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-[#EAEAEF] dark:border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#16181D] dark:text-slate-100">{t('title')}</h1>
            <p className="text-sm text-[#5A6072] dark:text-slate-300 mt-2">
              {t('subtitle')}
            </p>
          </div>
          
          <div className="flex bg-[#F6F6F8] dark:bg-slate-800 rounded-lg p-1 w-fit border border-[#EAEAEF] dark:border-slate-800">
            {['7d', '30d', '90d'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded font-medium text-xs transition-all ${
                  period === p
                    ? 'bg-white dark:bg-slate-900 text-[#16181D] dark:text-slate-100 shadow-sm'
                    : 'text-[#5A6072] dark:text-slate-300 hover:text-[#16181D] dark:hover:text-slate-100'
                }`}
              >
                {p === '7d' ? t('period7d') : p === '30d' ? t('period30d') : t('period90d')}
              </button>
            ))}
          </div>
        </header>

        {error && (
          <p className="text-xs text-[#E0484D] dark:text-red-300 bg-[#FCEBEB] dark:bg-red-900/30 border border-[#E0484D]/20 rounded-lg p-2.5">
            {error}
          </p>
        )}

        {tabError && (
          <p className="text-xs text-[#E0484D] dark:text-red-300 bg-[#FCEBEB] dark:bg-red-900/30 border border-[#E0484D]/20 rounded-lg p-2.5">
            {tabError}
          </p>
        )}

        {/* Tab Switcher */}
        <div className="flex bg-[#F6F6F8] dark:bg-slate-800 rounded-lg p-1 w-fit border border-[#EAEAEF] dark:border-slate-800">
          {([
            ['overview', t('tabs.overview')],
            ['best-time', t('tabs.bestTime')],
            ['social-listening', t('tabs.socialListening')],
            ['reports', t('tabs.reports')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`px-3 py-1.5 rounded font-medium text-xs transition-all ${
                activeTab === key
                  ? 'bg-white dark:bg-slate-900 text-[#16181D] dark:text-slate-100 shadow-sm'
                  : 'text-[#5A6072] dark:text-slate-300 hover:text-[#16181D] dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
        <>
        {/* KPI Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 p-5 shadow-sm">
            <span className="text-xs font-bold text-[#5A6072] dark:text-slate-300 uppercase tracking-wider">{t('published')}</span>
            <div className="text-3xl font-['Space_Grotesk'] font-bold text-[#16181D] dark:text-slate-100 mt-2">{totals.published}</div>
            <p className="text-[11px] text-[#959BA8] dark:text-slate-400 mt-1">{t('publishedHint')}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 p-5 shadow-sm">
            <span className="text-xs font-bold text-[#5A6072] dark:text-slate-300 uppercase tracking-wider">{t('failed')}</span>
            <div className="text-3xl font-['Space_Grotesk'] font-bold text-[#E0484D] mt-2">{totals.failed}</div>
            <p className="text-[11px] text-[#959BA8] dark:text-slate-400 mt-1">{t('failedHint')}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 p-5 shadow-sm">
            <span className="text-xs font-bold text-[#5A6072] dark:text-slate-300 uppercase tracking-wider">{t('scheduled')}</span>
            <div className="text-3xl font-['Space_Grotesk'] font-bold text-[#3B49DF] dark:text-[#7C86FF] mt-2">{totals.scheduled}</div>
            <p className="text-[11px] text-[#959BA8] dark:text-slate-400 mt-1">{t('scheduledHint')}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 p-5 shadow-sm">
            <span className="text-xs font-bold text-[#5A6072] dark:text-slate-300 uppercase tracking-wider">{t('drafts')}</span>
            <div className="text-3xl font-['Space_Grotesk'] font-bold text-[#5A6072] dark:text-slate-300 mt-2">{totals.drafts}</div>
            <p className="text-[11px] text-[#959BA8] dark:text-slate-400 mt-1">{t('draftsHint')}</p>
          </div>
        </div>

        {/* Connected Accounts Reach */}
        <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm">
          <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('accountsReach')}</h2>

          {accounts.length === 0 ? (
            <p className="text-xs text-[#959BA8] py-4 text-center">{t('noAccounts')}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {accounts.map((account) => {
                const history = historyByAccount[account.id];
                const isExpanded = expandedAccountId === account.id;

                return (
                  <div key={account.id} className="rounded-lg border border-[#EAEAEF] p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {account.avatarUrl ? (
                          <img className="h-8 w-8 rounded-full border border-[#EAEAEF]" src={account.avatarUrl} alt={account.name} />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-[#F1F1F4] flex items-center justify-center font-bold text-[#5A6072] text-xs">
                            {account.name[0]?.toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#16181D] truncate">{account.name}</p>
                          <p className="text-[10px] text-[#959BA8] capitalize">{account.platform}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-['Space_Grotesk'] font-bold text-[#16181D]">
                          {account.followerCount !== null ? account.followerCount.toLocaleString(locale) : '—'}
                        </p>
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => handleSyncMetrics(account.id)}
                            disabled={syncingAccountId === account.id}
                            className="text-[10px] text-[#3B49DF] hover:underline disabled:opacity-50"
                            type="button"
                          >
                            {syncingAccountId === account.id ? t('syncing') : t('sync')}
                          </button>
                          <button
                            onClick={() => handleToggleHistory(account.id)}
                            className="text-[10px] text-[#3B49DF] hover:underline"
                            type="button"
                          >
                            {t('history')}
                          </button>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-[#F1F1F4]">
                        {loadingHistoryId === account.id ? (
                          <p className="text-[10px] text-[#959BA8] animate-pulse">{t('loadingHistory')}</p>
                        ) : history && history.length > 0 ? (
                          <Sparkline points={history} />
                        ) : (
                          <p className="text-[10px] text-[#959BA8]">{t('noHistory')}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Chart Card */}
        <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm">
          <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('postsOverTime')}</h2>
          
          <div className="w-full overflow-x-auto">
            <div className="min-w-[760px] h-[200px] flex items-end gap-1 pb-4 relative">
              {/* SVG bar chart */}
              <svg width="100%" height={chartHeight} className="overflow-visible">
                {byDay.map((d, index) => {
                  const x = index * (chartWidth / byDay.length);
                  const totalHeight = (d.published + d.failed) * (chartHeight / maxVal);
                  const publishedHeight = d.published * (chartHeight / maxVal);
                  const failedHeight = d.failed * (chartHeight / maxVal);

                  return (
                    <g key={d.date} className="group cursor-pointer">
                      {/* Tooltip trigger hover area */}
                      <rect
                        x={x}
                        y={0}
                        width={barWidth}
                        height={chartHeight}
                        fill="transparent"
                      />
                      
                      {/* Published bar */}
                      <rect
                        x={x}
                        y={chartHeight - publishedHeight}
                        width={barWidth}
                        height={publishedHeight}
                        fill="#15A06A"
                        className="transition-all opacity-85 group-hover:opacity-100"
                        rx="2"
                      />

                      {/* Failed bar */}
                      {d.failed > 0 && (
                        <rect
                          x={x}
                          y={chartHeight - publishedHeight - failedHeight}
                          width={barWidth}
                          height={failedHeight}
                          fill="#E0484D"
                          className="transition-all opacity-85 group-hover:opacity-100"
                          rx="2"
                        />
                      )}
                      
                      {/* Simple date label under every few bars */}
                      {(byDay.length < 15 || index % 5 === 0) && (
                        <text
                          x={x + barWidth / 2}
                          y={chartHeight + 16}
                          fill="#959BA8"
                          fontSize="9.5"
                          fontFamily="var(--mono)"
                          textAnchor="middle"
                        >
                          {d.date.slice(5)}
                        </text>
                      )}

                      {/* Tooltip simulation using SVG <title> */}
                      <title>{t('chartTooltip', { date: d.date, published: d.published, failed: d.failed })}</title>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
          <div className="flex gap-4 mt-2 justify-center text-xs font-semibold text-[#5A6072]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-[#15A06A] inline-block"></span>
              {t('published')}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-[#E0484D] inline-block"></span>
              {t('failed')}
            </div>
          </div>
        </div>

        {/* Lower Grid (Platform stats & Top content) */}
        <div className="grid gap-6 md:grid-cols-3">
          {/* Stats by Platform */}
          <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm h-fit">
            <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('channelStats')}</h2>
            <div className="space-y-4">
              {Object.keys(byPlatform).length === 0 ? (
                <p className="text-xs text-[#959BA8] py-4 text-center">{t('noPlatformData')}</p>
              ) : (
                Object.entries(byPlatform).map(([platform, stats]: [string, any]) => {
                  const total = stats.published + stats.failed;
                  const successRate = total > 0 ? Math.round((stats.published / total) * 100) : 0;
                  
                  return (
                    <div key={platform} className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-[#16181D] capitalize">{platform}</span>
                        <span className="font-mono text-[#5A6072]">
                          {t('platformCount', { published: stats.published, failed: stats.failed })}
                        </span>
                      </div>
                      
                      <div className="w-full h-2 rounded bg-[#F1F1F4] overflow-hidden">
                        <div
                          className="h-full bg-[#3B49DF]"
                          style={{ width: `${successRate}%` }}
                        ></div>
                      </div>
                      
                      <div className="text-[10px] text-[#959BA8] flex justify-between">
                        <span>{t('successRate')}</span>
                        <span>{successRate}%</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Top content list */}
          <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm md:col-span-2 space-y-4">
            <h2 className="text-base font-semibold text-[#16181D]">{t('recentContent')}</h2>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#EAEAEF] text-[#959BA8] font-bold">
                    <th className="pb-3">{t('colTitle')}</th>
                    <th className="pb-3">{t('colPlatform')}</th>
                    <th className="pb-3">{t('colAccount')}</th>
                    <th className="pb-3">{t('colPublishDate')}</th>
                    <th className="pb-3 text-right">{t('colLink')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F1F4]">
                  {topContent.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#959BA8]">{t('noPublishedPosts')}</td>
                    </tr>
                  ) : (
                    topContent.map((post) => (
                      <tr key={post.id} className="text-[#16181D]">
                        <td className="py-3 font-semibold truncate max-w-[200px]">{post.title}</td>
                        <td className="py-3 capitalize font-mono">{post.platform}</td>
                        <td className="py-3 text-[#5A6072]">{post.socialAccountName}</td>
                        <td className="py-3 text-[#5A6072] font-mono">
                          {post.publishedAt ? new Date(post.publishedAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : tCommon('none')}
                        </td>
                        <td className="py-3 text-right">
                          {post.externalUrl ? (
                            <a
                              href={post.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#3B49DF] hover:underline font-semibold"
                            >
                              {t('open')}
                            </a>
                          ) : (
                            <span className="text-[#959BA8]">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Engagement Rate (Phase 6) */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm md:col-span-2">
            <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('bestPostsTitle')}</h2>
            {!engagement || engagement.bestPosts.length === 0 ? (
              <p className="text-xs text-[#959BA8]">{t('noEngagementData')}</p>
            ) : (
              <div className="space-y-3">
                {engagement.bestPosts.map((post) => (
                  <div key={post.scheduledPostId} className="flex justify-between items-center text-xs border-b border-[#F1F1F4] pb-2 last:border-0">
                    <div>
                      <p className="font-semibold text-[#16181D] truncate max-w-[260px]">{post.title}</p>
                      <p className="text-[#959BA8] capitalize">{post.platform} · {t('views', { count: post.views })}</p>
                    </div>
                    <span className="font-mono font-bold text-[#3B49DF]">{post.engagementRate.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm">
            <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('erPerPlatform')}</h2>
            {!engagement || engagement.platforms.length === 0 ? (
              <p className="text-xs text-[#959BA8]">{t('noData')}</p>
            ) : (
              <div className="space-y-3">
                {engagement.platforms.map((p) => (
                  <div key={p.platform} className="text-xs">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-[#16181D] capitalize">{p.platform}</span>
                      <span className="font-mono text-[#5A6072]">{p.avgEngagementRate.toFixed(1)}%</span>
                    </div>
                    <div className="w-full h-2 rounded bg-[#F1F1F4] overflow-hidden">
                      <div className="h-full bg-[#3B49DF]" style={{ width: `${Math.min(p.avgEngagementRate, 100)}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </>
        )}

        {activeTab === 'best-time' && (
          <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm">
            <h2 className="text-base font-semibold text-[#16181D] mb-1">{t('bestTimeTitle')}</h2>
            <p className="text-xs text-[#5A6072] mb-4">{t('bestTimeSubtitle')}</p>
            {tabLoading ? (
              <p className="text-xs text-[#959BA8] animate-pulse">{tCommon('loading')}</p>
            ) : !bestTime || bestTime.slots.length === 0 ? (
              <p className="text-xs text-[#959BA8]">{t('notEnoughData')}</p>
            ) : (
              <>
                <div className="mb-6">
                  <h3 className="text-xs font-bold text-[#5A6072] uppercase tracking-wider mb-3">{t('recommendedSlots')}</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {bestTime.recommended.map((slot, i) => (
                      <div key={i} className="rounded-lg border border-[#3B49DF]/20 bg-[#3B49DF]/5 p-4">
                        <p className="text-sm font-bold text-[#16181D]">
                          {weekdays[slot.weekday]}
                        </p>
                        <p className="text-xs text-[#5A6072]">{t('hourLabel', { hour: slot.hour })}</p>
                        <p className="text-lg font-mono font-bold text-[#3B49DF] mt-1">{t('erValue', { rate: slot.avgEngagementRate.toFixed(1) })}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#EAEAEF] text-[#959BA8] font-bold">
                        <th className="pb-2">{t('colDay')}</th>
                        <th className="pb-2">{t('colHour')}</th>
                        <th className="pb-2">{t('colAvgEr')}</th>
                        <th className="pb-2">{t('colPostCount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F1F4]">
                      {[...bestTime.slots].sort((a, b) => b.avgEngagementRate - a.avgEngagementRate).map((slot, i) => (
                        <tr key={i} className="text-[#16181D]">
                          <td className="py-2">{weekdays[slot.weekday]}</td>
                          <td className="py-2 font-mono">{slot.hour}:00</td>
                          <td className="py-2 font-mono">{slot.avgEngagementRate.toFixed(1)}%</td>
                          <td className="py-2 text-[#959BA8]">{slot.sampleSize}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'social-listening' && (
          <div className="grid gap-4 md:grid-cols-3">
            <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm">
              <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('sentimentTitle')}</h2>
              {tabLoading || !listening ? (
                <p className="text-xs text-[#959BA8] animate-pulse">{tCommon('loading')}</p>
              ) : listening.total === 0 ? (
                <p className="text-xs text-[#959BA8]">{t('noComments')}</p>
              ) : (
                <div className="space-y-3">
                  {[
                    [t('positive'), listening.breakdown.positive, '#1F9D55'],
                    [t('neutral'), listening.breakdown.neutral, '#959BA8'],
                    [t('negative'), listening.breakdown.negative, '#E0484D'],
                  ].map(([label, count, color]: any) => {
                    const pct = listening.total > 0 ? Math.round((count / listening.total) * 100) : 0;
                    return (
                      <div key={label} className="text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="font-semibold text-[#16181D]">{label}</span>
                          <span className="font-mono text-[#5A6072]">{count} ({pct}%)</span>
                        </div>
                        <div className="w-full h-2 rounded bg-[#F1F1F4] overflow-hidden">
                          <div className="h-full" style={{ width: `${pct}%`, backgroundColor: color }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm md:col-span-2">
              <h2 className="text-base font-semibold text-[#16181D] mb-4">{t('flaggedTitle')}</h2>
              {tabLoading || !listening ? (
                <p className="text-xs text-[#959BA8] animate-pulse">{tCommon('loading')}</p>
              ) : listening.flagged.length === 0 ? (
                <p className="text-xs text-[#959BA8]">{t('noNegativeComments')}</p>
              ) : (
                <div className="space-y-3">
                  {listening.flagged.map((c) => (
                    <div key={c.id} className="border border-[#E0484D]/20 bg-[#FCEBEB] rounded-lg p-3">
                      <div className="flex justify-between text-[11px] text-[#959BA8] mb-1">
                        <span className="font-semibold text-[#16181D]">{c.authorName}</span>
                        <span>{new Date(c.publishedAt).toLocaleDateString(locale)}</span>
                      </div>
                      <p className="text-xs text-[#16181D]">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="bg-white rounded-xl border border-[#EAEAEF] p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#16181D]">{t('reportsTitle')}</h2>
                <p className="text-xs text-[#5A6072] mt-1">{t('reportsSubtitle')}</p>
              </div>
              <button
                onClick={handleGenerateReport}
                disabled={generatingReport}
                className="rounded-lg bg-[#3B49DF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 hover:bg-[#2f3bc4]"
              >
                {generatingReport ? t('generating') : t('generateReport')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#EAEAEF] text-[#959BA8] font-bold">
                    <th className="pb-2">{t('colPeriod')}</th>
                    <th className="pb-2">{t('colStatus')}</th>
                    <th className="pb-2">{t('colGenerated')}</th>
                    <th className="pb-2 text-right">{t('colFile')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F1F4]">
                  {reports.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-[#959BA8]">{t('noReports')}</td>
                    </tr>
                  ) : (
                    reports.map((r) => (
                      <tr key={r.id} className="text-[#16181D]">
                        <td className="py-2 font-mono">
                          {new Date(r.periodStart).toLocaleDateString(locale)} — {new Date(r.periodEnd).toLocaleDateString(locale)}
                        </td>
                        <td className="py-2">
                          <span className={
                            r.status === 'completed' ? 'text-[#1F9D55] font-semibold' :
                            r.status === 'failed' ? 'text-[#E0484D] font-semibold' : 'text-[#959BA8]'
                          }>
                            {r.status === 'completed' ? t('statusReady') : r.status === 'failed' ? t('statusFailed') : t('statusInProgress')}
                          </span>
                          {r.status === 'failed' && r.errorMessage && (
                            <p className="text-[10px] text-[#E0484D] mt-0.5">{r.errorMessage}</p>
                          )}
                        </td>
                        <td className="py-2 text-[#5A6072] font-mono">
                          {new Date(r.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="py-2 text-right">
                          {r.fileUrl ? (
                            <a href={r.fileUrl} target="_blank" rel="noreferrer" className="text-[#3B49DF] hover:underline font-semibold">
                              {t('downloadPdf')}
                            </a>
                          ) : (
                            <span className="text-[#959BA8]">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

function Sparkline({ points }: { points: { date: string; followers: number }[] }) {
  const locale = useLocale();
  const width = 240;
  const height = 48;
  const values = points.map((p) => p.followers);
  const min = Math.min(...values);
  const max = Math.max(...values, min + 1);

  const coords = points.map((p, index) => {
    const x = (index / Math.max(points.length - 1, 1)) * width;
    const y = height - ((p.followers - min) / (max - min)) * height;
    return `${x},${y}`;
  });

  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div>
      <svg width={width} height={height} className="overflow-visible">
        <polyline points={coords.join(' ')} fill="none" stroke="#3B49DF" strokeWidth="1.5" />
      </svg>
      <div className="flex justify-between text-[9px] text-[#959BA8] mt-1" style={{ width }}>
        <span>{first.date} · {first.followers.toLocaleString(locale)}</span>
        <span>{last.date} · {last.followers.toLocaleString(locale)}</span>
      </div>
    </div>
  );
}
