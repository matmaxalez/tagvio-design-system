'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { clearAccessToken, getMe, getSocialAccounts, MeResponse, logout } from '../../lib/api';
import { pickActiveWorkspace, setActiveWorkspaceId, workspaceColor, workspaceInitials } from '../../lib/workspace';
import NotificationsDropdown from '../../components/NotificationsDropdown';
import CommandPalette from '../../components/CommandPalette';
import OnboardingWizard from '../../components/OnboardingWizard';
import BillingLimitBanner from '../../components/BillingLimitBanner';
import { ThemeProvider } from '../../components/ThemeProvider';
import ThemeToggle from '../../components/ThemeToggle';
import { DialogProvider } from '../../components/DialogProvider';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import { Logo } from '../../components/Logo';


export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const t = useTranslations('Nav');
  const tCommon = useTranslations('Common');
  const [data, setData] = useState<MeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasSocialAccounts, setHasSocialAccounts] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);

  useEffect(() => {
    void loadUser();
  }, []);

  useEffect(() => {
    const handler = () => { void silentRefreshUser(); };
    window.addEventListener('splot:refresh-layout', handler);
    return () => window.removeEventListener('splot:refresh-layout', handler);
  }, []);

  async function loadUser() {
    try {
      setIsLoading(true);
      const res = await getMe();
      setData(res);
      const workspaceId = pickActiveWorkspace(res.workspaces)?.id;
      if (workspaceId) {
        try {
          const accountsRes = await getSocialAccounts(workspaceId);
          setHasSocialAccounts(accountsRes.accounts.some((a) => a.status === 'connected'));
        } catch {
          setHasSocialAccounts(false);
        }
      }
    } catch {
      clearAccessToken();
      router.push('/login');
    } finally {
      setIsLoading(false);
    }
  }

  async function silentRefreshUser() {
    try {
      const res = await getMe();
      setData(res);
      const workspaceId = pickActiveWorkspace(res.workspaces)?.id;
      if (workspaceId) {
        try {
          const accountsRes = await getSocialAccounts(workspaceId);
          setHasSocialAccounts(accountsRes.accounts.some((a) => a.status === 'connected'));
        } catch {
          setHasSocialAccounts(false);
        }
      }
    } catch {
      // silent — do not redirect or clear token
    }
  }

  function handleLogout() {
    void logout();
    router.push('/login');
  }

  function handleSwitchWorkspace(id: string) {
    setActiveWorkspaceId(id);
    setWorkspaceMenuOpen(false);
    window.dispatchEvent(new CustomEvent('splot:refresh-layout'));
    router.push('/dashboard');
  }

  if (isLoading) {
    return (
      <ThemeProvider>
        <div className="flex h-screen w-screen items-center justify-center bg-[#F7F8FF] dark:bg-[#070B1A]">
          <div className="text-sm font-medium text-[#5B6180] dark:text-[#A6ADCC] animate-pulse">{t('loadingPanel')}</div>
        </div>
      </ThemeProvider>
    );
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);
  const isOwnerOrAdmin = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'admin';

  const menuItems = [
    { href: '/dashboard', label: t('dashboard'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>
    )},
    { href: '/dashboard/content', label: t('contentStudio'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
    )},
    { href: '/dashboard/media', label: t('mediaLibrary'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
    )},
    { href: '/dashboard/calendar', label: t('calendar'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="17" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
    )},
    { href: '/dashboard/scheduler', label: t('scheduler'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
    )},
    { href: '/dashboard/analytics', label: t('analytics'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
    )},
    { href: '/dashboard/competitors', label: t('competitors'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4"/><circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/></svg>
    )},
    { href: '/dashboard/comments', label: t('comments'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
    )},
    { href: '/dashboard/social-accounts', label: t('socialAccounts'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
    )},
    { href: '/dashboard/agency', label: t('agency'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="4" height="14"/><rect x="10" y="3" width="4" height="18"/><rect x="18" y="10" width="4" height="11"/></svg>
    )},
    { href: '/dashboard/settings', label: t('settings'), icon: (
      <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
    )},
  ];

  return (
    <ThemeProvider>
    <div className="min-h-screen bg-[#F7F8FF] dark:bg-[#070B1A] flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 dark:bg-black/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — permanently on the brand navy chrome, independent of the app theme toggle */}
      <aside className={`w-[248px] bg-[#0B1020] border-r border-[#1C2340] flex flex-col fixed top-0 bottom-0 left-0 z-50 transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        {/* Brand Header */}
        <div className="flex items-center gap-[10px] p-[18px_18px_16px]">
          <Logo size={28} dark wordmarkClassName="font-display font-semibold text-[15px] tracking-[-.02em]" />
        </div>

        {/* Workspace Selector */}
        {activeWorkspace ? (
          <div className="relative mx-3 mb-2">
            <div
              className="p-[8px_10px] rounded-[9px] border border-[#1C2340] flex items-center gap-[9px] hover:bg-[#141A30] transition-colors cursor-pointer"
              onClick={() => setWorkspaceMenuOpen((v) => !v)}
            >
              <div
                className="w-[26px] h-[26px] rounded-[7px] grid place-items-center text-white font-display font-semibold text-[12px] flex-none"
                style={{ backgroundImage: `linear-gradient(to bottom right, ${workspaceColor(activeWorkspace.id)[0]}, ${workspaceColor(activeWorkspace.id)[1]})` }}
              >
                {workspaceInitials(activeWorkspace.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[12.5px] text-white truncate">{activeWorkspace.name}</div>
                <div className="text-[11px] text-[#7B82A8] truncate">{activeWorkspace.defaultTimezone}</div>
              </div>
              {(data?.workspaces.length ?? 0) > 1 && (
                <svg className="w-3.5 h-3.5 text-[#7B82A8] flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
              )}
            </div>
            {workspaceMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setWorkspaceMenuOpen(false)} />
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-[#151A2B] border border-[#232A45] rounded-[9px] shadow-lg overflow-hidden">
                  {data?.workspaces.map((w) => (
                    <div
                      key={w.id}
                      onClick={() => handleSwitchWorkspace(w.id)}
                      className={`p-[8px_10px] flex items-center gap-[9px] cursor-pointer transition-colors ${
                        w.id === activeWorkspace.id ? 'bg-[#1C2340]' : 'hover:bg-[#141A30]'
                      }`}
                    >
                      <div
                        className="w-[22px] h-[22px] rounded-[6px] grid place-items-center text-white font-display font-semibold text-[10px] flex-none"
                        style={{ backgroundImage: `linear-gradient(to bottom right, ${workspaceColor(w.id)[0]}, ${workspaceColor(w.id)[1]})` }}
                      >
                        {workspaceInitials(w.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[12.5px] text-white truncate">{w.name}</div>
                        {w.isClientWorkspace && (
                          <div className="text-[10px] text-[#A78BFA] font-medium">klient</div>
                        )}
                      </div>
                      {w.id === activeWorkspace.id && (
                        <svg className="w-3.5 h-3.5 text-[#8B9CFF] flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : null}

        {/* Navigation Menu */}
        <nav className="p-[6px_12px] flex-1 overflow-y-auto space-y-1">
          <div className="text-[10.5px] font-bold tracking-[.06em] uppercase text-[#5B6180] p-[14px_10px_6px]">
            {t('menu')}
          </div>

          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-[11px] p-[8px_10px] rounded-[9px] font-medium text-[13px] transition-colors ${
                  isActive
                    ? 'text-white bg-gradient-to-br from-[rgba(56,130,246,0.25)] to-[rgba(236,72,153,0.25)]'
                    : 'text-[#8A90B5] hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}

          {isOwnerOrAdmin && (
            <Link
              href="/dashboard/approvals"
              className={`flex items-center gap-[11px] p-[8px_10px] rounded-[9px] font-medium text-[13px] transition-colors ${
                pathname === '/dashboard/approvals'
                  ? 'text-white bg-gradient-to-br from-[rgba(56,130,246,0.25)] to-[rgba(236,72,153,0.25)]'
                  : 'text-[#8A90B5] hover:bg-white/5 hover:text-white'
              }`}
            >
              <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
              <span>{t('approvals')}</span>
            </Link>
          )}

          {isOwnerOrAdmin && (
            <Link
              href="/dashboard/audit-logs"
              className={`flex items-center gap-[11px] p-[8px_10px] rounded-[9px] font-medium text-[13px] transition-colors ${
                pathname === '/dashboard/audit-logs'
                  ? 'text-white bg-gradient-to-br from-[rgba(56,130,246,0.25)] to-[rgba(236,72,153,0.25)]'
                  : 'text-[#8A90B5] hover:bg-white/5 hover:text-white'
              }`}
            >
              <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
              <span>{t('auditLogs')}</span>
            </Link>
          )}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-[#1C2340]">
          <div className="flex items-center gap-[10px] p-[6px_8px] rounded-[9px] hover:bg-white/5 transition-colors cursor-pointer group">
            <Link href="/dashboard/profile" className="flex items-center gap-[10px] flex-1 min-w-0">
              <div className="w-[28px] h-[28px] rounded-full bg-gradient-to-br from-[#3882F6] to-[#A855F7] grid place-items-center text-[11px] font-semibold text-white flex-none">
                {data?.user.name.substring(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[12.5px] text-white truncate group-hover:text-[#8B9CFF] transition-colors">
                  {data?.user.name}
                </div>
                <div className="text-[11px] text-[#7B82A8] truncate">
                  {activeWorkspace?.role || 'user'}
                </div>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              className="text-[#7B82A8] hover:text-[#F87171] p-1 flex-none"
              title={t('logout')}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-[248px] min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="h-[60px] bg-white dark:bg-[#151A2B] border-b border-[#E1E5F5] dark:border-[#232A45] px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20 flex-none">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden w-11 h-11 grid place-items-center rounded-lg hover:bg-[#F2F4FA] dark:hover:bg-[#1C2340] text-[#5B6180] dark:text-[#A6ADCC]"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('openMenu')}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
            <div className="text-[13px] text-[#5B6180] dark:text-[#A6ADCC] font-medium hidden sm:block">
              {t('activeWorkspace')} <span className="text-[#0B1020] dark:text-white font-semibold">{activeWorkspace?.name || tCommon('none')}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <ThemeToggle />
            <CommandPalette workspaceId={activeWorkspace?.id} />
            {activeWorkspace && (
              <NotificationsDropdown workspaceId={activeWorkspace.id} />
            )}
          </div>
        </header>
        {activeWorkspace && <BillingLimitBanner workspaceId={activeWorkspace.id} />}
        <DialogProvider>
          <div className="flex-1">
            {children}
          </div>
        </DialogProvider>
      </main>
      {activeWorkspace && (
        <OnboardingWizard
          workspaceId={activeWorkspace.id}
          workspaceName={activeWorkspace.name}
          hasSocialAccounts={hasSocialAccounts}
        />
      )}
    </div>
    </ThemeProvider>
  );
}
