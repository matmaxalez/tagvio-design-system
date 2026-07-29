'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import {
  getMe,
  getAuditLogs,
  downloadAuditLogsCsv,
  AuditLogEntry,
  Workspace,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';

// ─── helpers ─────────────────────────────────────────────────────────────────

const ACTION_GROUPS: Record<string, string[]> = {
  'All actions': [],
  Workspace: ['workspace.created', 'workspace.updated'],
  Members: ['member.joined', 'member.invited', 'member.updated', 'member.removed'],
  'Social Accounts': ['social_account.connected', 'social_account.reauthorized', 'social_account.disconnected'],
  Content: ['content_item.created', 'content_item.updated', 'content_item.deleted'],
  Publishing: ['scheduled_post.created', 'scheduled_post.cancelled', 'scheduled_post.published', 'scheduled_post.failed'],
};

// Maps the ACTION_GROUPS logic labels to their i18n keys under `groups.*`.
const GROUP_LABEL_KEYS: Record<string, string> = {
  'All actions': 'allActions',
  Workspace: 'workspace',
  Members: 'members',
  'Social Accounts': 'socialAccounts',
  Content: 'content',
  Publishing: 'publishing',
};

const ENTITY_TYPES = ['', 'workspace', 'workspace_member', 'social_account', 'media_asset', 'content_item', 'scheduled_post'];

function actionBadgeColor(action: string): string {
  if (action.includes('created') || action.includes('connected') || action.includes('joined') || action.includes('published')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-700/40';
  }
  if (action.includes('deleted') || action.includes('removed') || action.includes('disconnected') || action.includes('failed')) {
    return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-700/40';
  }
  if (action.includes('updated') || action.includes('reauthorized')) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700/40';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#2A3050]/40 dark:text-[#A6ADCC] dark:border-slate-600/40';
}

function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleString(locale, {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

// ─── component ───────────────────────────────────────────────────────────────

export default function AuditLogsPage() {
  const t = useTranslations('AuditLogs');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const router = useRouter();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [userRole, setUserRole] = useState<string>('');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  // filters
  const [actionFilter, setActionFilter] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 25;

  // detail drawer
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);

  const load = useCallback(async (ws: Workspace, action: string, entityType: string, offset: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await getAuditLogs(ws.id, {
        limit: PAGE_SIZE,
        offset,
        action: action || undefined,
        entityType: entityType || undefined,
      });
      setLogs(data.logs);
      setTotal(data.total);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('errorLoad'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    (async () => {
      try {
        const me = await getMe();
        if (!me.user) { router.push('/login'); return; }
        if (!me.workspaces.length) { router.push('/dashboard'); return; }
        const ws = pickActiveWorkspace(me.workspaces)!;
        const role = ws.role;
        setWorkspace(ws);
        setUserRole(role);
        if (!['owner', 'admin'].includes(role)) {
          setError(t('errorAccessDenied'));
          setLoading(false);
          return;
        }
        await load(ws, '', '', 0);
      } catch {
        router.push('/login');
      }
    })();
  }, [router, load, t]);

  const applyFilter = async () => {
    setPage(0);
    if (workspace) await load(workspace, actionFilter, entityTypeFilter, 0);
  };

  const goToPage = async (p: number) => {
    setPage(p);
    if (workspace) await load(workspace, actionFilter, entityTypeFilter, p * PAGE_SIZE);
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handleExport = async () => {
    if (!workspace) return;
    setExporting(true);
    setExportError('');
    try {
      await downloadAuditLogsCsv(workspace.id, {
        action: actionFilter || undefined,
        entityType: entityTypeFilter || undefined,
      });
    } catch (e: unknown) {
      setExportError(e instanceof Error ? e.message : t('errorExport'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070B1A] dark:text-[#F5F7FF] font-sans">
      {/* Page header (not sticky — the dashboard shell already provides the top bar) */}
      <header className="bg-white dark:bg-[#151A2B] border-b border-slate-200 dark:border-[#232A45] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-slate-500 hover:text-violet-600 dark:text-[#A6ADCC] dark:hover:text-violet-400 transition-colors text-sm flex items-center gap-1"
          >
            ← {t('backToDashboard')}
          </button>
          <span className="text-slate-300 dark:text-[#5B6180]">|</span>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">{t('title')}</h1>
          {workspace && (
            <span className="text-sm text-slate-500 dark:text-[#A6ADCC]">— {workspace.name}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {!error && (
            <button
              onClick={handleExport}
              disabled={exporting}
              className="text-xs px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#1C2340] dark:hover:bg-[#2A3050] dark:disabled:opacity-50 dark:text-[#E1E5F5] rounded-lg border dark:border-[#2A3050] disabled:opacity-50 transition-colors"
            >
              {exporting ? t('exporting') : t('exportCsv')}
            </button>
          )}
          <span className="text-xs text-slate-500 dark:text-[#7B82A8] bg-slate-100 dark:bg-[#1C2340] px-3 py-1 rounded-full border border-slate-200 dark:border-[#2A3050]">
            {t('adminOnly')}
          </span>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Error / Access Denied */}
        {error && !loading && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-700/40 dark:text-red-300 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {exportError && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-700/40 dark:text-red-300 rounded-xl p-4 text-sm">
            {exportError}
          </div>
        )}

        {/* Filters */}
        {!error && (
          <div className="mb-6 bg-white dark:bg-[#151A2B] border border-slate-200 dark:border-[#232A45] rounded-2xl p-5 flex flex-wrap gap-4 items-end">
            <div className="flex flex-col gap-1 flex-1 min-w-[180px]">
              <label className="text-xs text-slate-500 dark:text-[#A6ADCC] font-medium">{t('filterByAction')}</label>
              <input
                type="text"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                placeholder={t('actionPlaceholder')}
                className="bg-white dark:bg-[#1C2340] border border-slate-200 dark:border-[#2A3050] rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1 min-w-[160px]">
              <label className="text-xs text-slate-500 dark:text-[#A6ADCC] font-medium">{t('entityType')}</label>
              <select
                value={entityTypeFilter}
                onChange={(e) => setEntityTypeFilter(e.target.value)}
                className="bg-white dark:bg-[#1C2340] border border-slate-200 dark:border-[#2A3050] rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 transition-colors"
              >
                {ENTITY_TYPES.map((et) => (
                  <option key={et} value={et}>{et || t('allEntityTypes')}</option>
                ))}
              </select>
            </div>
            <button
              onClick={applyFilter}
              disabled={loading}
              className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {t('apply')}
            </button>
            <button
              onClick={() => { setActionFilter(''); setEntityTypeFilter(''); setPage(0); if (workspace) load(workspace, '', '', 0); }}
              disabled={loading}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-[#2A3050] dark:hover:bg-slate-600 dark:text-[#E1E5F5] disabled:opacity-50 text-sm rounded-lg transition-colors"
            >
              {t('clear')}
            </button>
            <div className="ml-auto text-xs text-slate-500 self-end pb-2">
              {t('totalEntries', { count: total })}
            </div>
          </div>
        )}

        {/* Quick filter pills */}
        {!error && (
          <div className="mb-4 flex flex-wrap gap-2">
            {Object.entries(ACTION_GROUPS).map(([label, actions]) => (
              <button
                key={label}
                onClick={() => {
                  const f = actions[0] || '';
                  setActionFilter(f);
                  setPage(0);
                  if (workspace) load(workspace, f, entityTypeFilter, 0);
                }}
                className="text-xs px-3 py-1 rounded-full border border-slate-200 bg-white hover:border-violet-500 hover:text-violet-600 text-slate-500 dark:border-[#2A3050] dark:bg-[#1C2340] dark:hover:text-violet-300 dark:text-[#A6ADCC] transition-colors"
              >
                {t(`groups.${GROUP_LABEL_KEYS[label]}`)}
              </button>
            ))}
          </div>
        )}

        {/* Table */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white dark:bg-[#151A2B] border border-slate-200 dark:border-[#232A45] rounded-xl p-4 animate-pulse">
                <div className="h-4 bg-slate-100 dark:bg-[#1C2340] rounded w-1/3 mb-2" />
                <div className="h-3 bg-slate-100 dark:bg-[#1C2340] rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : !error && logs.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <div className="text-4xl mb-4">📋</div>
            <p className="text-lg font-medium text-slate-600 dark:text-[#A6ADCC] mb-2">{t('emptyTitle')}</p>
            <p className="text-sm">{t('emptyDescription')}</p>
          </div>
        ) : !error ? (
          <>
            <div className="bg-white dark:bg-[#151A2B] border border-slate-200 dark:border-[#232A45] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#232A45] text-slate-500 dark:text-[#A6ADCC] text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-3">{t('th.action')}</th>
                    <th className="text-left px-4 py-3">{t('th.entity')}</th>
                    <th className="text-left px-4 py-3">{t('th.user')}</th>
                    <th className="text-left px-4 py-3">{t('th.time')}</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#232A45]/50">
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#232A45]/40 transition-colors cursor-pointer"
                      onClick={() => setSelected(log)}
                    >
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded-full border font-mono ${actionBadgeColor(log.action)}`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-[#A6ADCC]">
                        <span className="font-medium text-slate-700 dark:text-[#A6ADCC]">{log.entityType}</span>
                        {log.entityId && (
                          <span className="ml-1 text-xs text-slate-400 dark:text-[#5B6180] font-mono">
                            #{log.entityId.slice(0, 8)}…
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-[#A6ADCC]">
                        {log.user ? (
                          <span className="text-slate-700 dark:text-[#A6ADCC]">{log.user.name}</span>
                        ) : (
                          <span className="text-slate-400 dark:text-[#5B6180] italic">{t('system')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                        {formatDate(log.createdAt, locale)}
                      </td>
                      <td className="px-4 py-3 text-slate-400 dark:text-[#5B6180] text-xs">
                        →
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between text-sm text-slate-500 dark:text-[#A6ADCC]">
                <span>
                  {t('showing', { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, total), total })}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => goToPage(page - 1)}
                    disabled={page === 0}
                    className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 dark:bg-[#1C2340] dark:hover:bg-[#2A3050] dark:border-[#2A3050] disabled:opacity-40 rounded-lg transition-colors"
                  >
                    ← {tCommon('previous')}
                  </button>
                  {(() => {
                    // Sliding window of up to 7 page numbers centred on the current page,
                    // so navigation past page 7 still shows (and highlights) the current page.
                    const windowSize = Math.min(7, totalPages);
                    const start = Math.max(0, Math.min(page - Math.floor(windowSize / 2), totalPages - windowSize));
                    return [...Array(windowSize)].map((_, i) => {
                      const p = start + i;
                      return (
                        <button
                          key={p}
                          onClick={() => goToPage(p)}
                          className={`px-3 py-1 rounded-lg transition-colors ${p === page ? 'bg-violet-600 text-white' : 'bg-white hover:bg-slate-100 border border-slate-200 dark:bg-[#1C2340] dark:hover:bg-[#2A3050] dark:border-[#2A3050]'}`}
                        >
                          {p + 1}
                        </button>
                      );
                    });
                  })()}
                  <button
                    onClick={() => goToPage(page + 1)}
                    disabled={page >= totalPages - 1}
                    className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 dark:bg-[#1C2340] dark:hover:bg-[#2A3050] dark:border-[#2A3050] disabled:opacity-40 rounded-lg transition-colors"
                  >
                    {tCommon('next')} →
                  </button>
                </div>
              </div>
            )}
          </>
        ) : null}
      </main>

      {/* Detail Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex"
          onClick={() => setSelected(null)}
        >
          <div className="flex-1 bg-black/50 backdrop-blur-sm" />
          <div
            className="w-full max-w-lg bg-white dark:bg-[#151A2B] border-l border-slate-200 dark:border-[#232A45] p-6 overflow-y-auto flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className={`inline-flex text-xs px-2 py-0.5 rounded-full border font-mono ${actionBadgeColor(selected.action)}`}>
                  {selected.action}
                </span>
                <p className="text-slate-500 text-xs mt-1">{formatDate(selected.createdAt, locale)}</p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="text-slate-400 hover:text-slate-700 dark:text-[#7B82A8] dark:hover:text-white text-xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-slate-500 mb-1">{t('entityType')}</p>
                <p className="text-slate-800 dark:text-[#E1E5F5] font-medium">{selected.entityType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">{t('entityId')}</p>
                <p className="text-slate-500 dark:text-[#A6ADCC] font-mono text-xs">{selected.entityId || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">{t('th.user')}</p>
                <p className="text-slate-800 dark:text-[#E1E5F5]">{selected.user?.name || t('system')}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">{t('email')}</p>
                <p className="text-slate-500 dark:text-[#A6ADCC] text-xs">{selected.user?.email || '—'}</p>
              </div>
            </div>

            {selected.before != null && (
              <div>
                <p className="text-xs text-slate-500 mb-2">{t('before')}</p>
                <pre className="bg-slate-100 text-slate-700 dark:bg-[#1C2340] dark:text-[#A6ADCC] text-xs rounded-lg p-3 overflow-auto max-h-48 border border-slate-200 dark:border-[#2A3050]">
                  {JSON.stringify(selected.before, null, 2)}
                </pre>
              </div>
            )}

            {selected.after != null && (
              <div>
                <p className="text-xs text-slate-500 mb-2">{t('after')}</p>
                <pre className="bg-slate-100 text-slate-700 dark:bg-[#1C2340] dark:text-[#A6ADCC] text-xs rounded-lg p-3 overflow-auto max-h-48 border border-slate-200 dark:border-[#2A3050]">
                  {JSON.stringify(selected.after, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
