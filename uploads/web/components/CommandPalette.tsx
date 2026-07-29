'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { getContentItems, ContentItem } from '../lib/api';

const NAV_ITEMS: { href: string; key: string }[] = [
  { href: '/dashboard', key: 'dashboard' },
  { href: '/dashboard/content', key: 'contentStudio' },
  { href: '/dashboard/content/compose', key: 'compose' },
  { href: '/dashboard/media', key: 'mediaLibrary' },
  { href: '/dashboard/calendar', key: 'calendar' },
  { href: '/dashboard/scheduler', key: 'scheduler' },
  { href: '/dashboard/analytics', key: 'analytics' },
  { href: '/dashboard/competitors', key: 'competitors' },
  { href: '/dashboard/comments', key: 'comments' },
  { href: '/dashboard/social-accounts', key: 'socialAccounts' },
  { href: '/dashboard/approvals', key: 'approvals' },
  { href: '/dashboard/audit-logs', key: 'auditLogs' },
  { href: '/dashboard/settings', key: 'settings' },
];

export default function CommandPalette({ workspaceId }: { workspaceId?: string }) {
  const t = useTranslations('Common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [content, setContent] = useState<ContentItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open && workspaceId && content.length === 0) {
      getContentItems(workspaceId)
        .then((res) => setContent(res.content))
        .catch(() => setContent([]));
    }
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open, workspaceId]);

  const navItems = useMemo(
    () => NAV_ITEMS.map((item) => ({ href: item.href, label: t(`commandPalette.nav.${item.key}`) })),
    [t],
  );

  const navMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [query, navItems]);

  const contentMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return content.filter((c) => c.title.toLowerCase().includes(q)).slice(0, 8);
  }, [query, content]);

  const results = useMemo(
    () => [
      ...navMatches.map((item) => ({ type: 'nav' as const, href: item.href, label: item.label })),
      ...contentMatches.map((c) => ({ type: 'content' as const, href: `/dashboard/content/${c.id}`, label: c.title })),
    ],
    [navMatches, contentMatches],
  );

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg border border-[#EAEAEF] dark:border-slate-800 bg-[#F6F6F8] dark:bg-slate-800 px-3 py-1.5 text-[12.5px] text-[#5A6072] dark:text-slate-300 hover:bg-[#EEEEF3] dark:hover:bg-slate-700 transition-colors"
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <span>{t('commandPalette.trigger')}</span>
        <kbd className="rounded border border-[#D8DBE6] dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-[#959BA8] dark:text-slate-400">
          ⌘K
        </kbd>
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/40 backdrop-blur-sm pt-[12vh] p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((i) => Math.max(i - 1, 0));
            } else if (e.key === 'Enter' && results[activeIndex]) {
              go(results[activeIndex].href);
            }
          }}
          placeholder={t('commandPalette.placeholder')}
          className="w-full border-b border-slate-100 dark:border-slate-800 dark:bg-slate-900 px-4 py-3.5 text-sm outline-none dark:text-slate-100 dark:placeholder-slate-500"
        />
        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-slate-400 dark:text-slate-400">{t('commandPalette.noResults')}</p>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.type}-${item.href}-${idx}`}
                onClick={() => go(item.href)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                  idx === activeIndex ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate text-slate-900 dark:text-slate-100">{item.label}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-400">
                  {item.type === 'nav' ? t('commandPalette.typePage') : t('commandPalette.typePost')}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
