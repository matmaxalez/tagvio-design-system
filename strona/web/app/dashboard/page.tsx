'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  clearAccessToken,
  isAuthError,
  createWorkspace,
  getMe,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  MeResponse,
  removeWorkspaceMember,
  updateWorkspaceMember,
  WorkspaceMembersResponse,
  getDashboard,
  retryScheduledPost,
  DashboardData,
} from '../../lib/api';
import { pickActiveWorkspace } from '../../lib/workspace';
import { useDialog } from '../../components/DialogProvider';
import { useTranslations, useLocale } from 'next-intl';
import { LogoMark } from '../../components/Logo';

const inviteRoles = ['admin', 'editor', 'viewer'];
const memberRoles = ['owner', 'admin', 'editor', 'viewer'];

export default function DashboardPage() {
  const router = useRouter();
  const { alert } = useDialog();
  const t = useTranslations('Dashboard');
  const tCommon = useTranslations('Common');
  const locale = useLocale();

  // Base Workspace & Auth State
  const [data, setData] = useState<MeResponse | null>(null);
  const [memberData, setMemberData] = useState<WorkspaceMembersResponse | null>(null);
  const [workspaceName, setWorkspaceName] = useState('');
  const [timezone, setTimezone] = useState('Europe/Brussels');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  
  // Dashboard Overview state
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [showChecklist, setShowChecklist] = useState(true);
  const [retryingPostId, setRetryingPostId] = useState<string | null>(null);

  // Status Alerts
  const [error, setError] = useState<string | null>(null);
  const [inviteMessage, setInviteMessage] = useState<{ text: string; link?: string } | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  useEffect(() => {
    void loadDashboard();
  }, []);

  async function loadDashboard() {
    try {
      setIsLoading(true);
      const nextData = await getMe();
      setData(nextData);
      setError(null);

      const workspace = pickActiveWorkspace(nextData.workspaces);
      if (workspace) {
        // Parallel load members and dashboard metrics
        const [membersRes, dashRes] = await Promise.all([
          getWorkspaceMembers(workspace.id),
          getDashboard(workspace.id),
        ]);
        setMemberData(membersRes);
        setDashboardData(dashRes);
        
        // Hide checklist if everything is already done
        const ch = dashRes.onboarding_checklist;
        const allDone = ch.workspace_created && ch.social_account_connected && ch.media_uploaded && ch.first_post_created && ch.first_post_scheduled;
        if (allDone) {
          setShowChecklist(false);
        }
      } else {
        setMemberData(null);
        setDashboardData(null);
      }
    } catch (caught) {
      // Only treat a genuine 401 as a session failure. A transient 5xx (or any non-auth
      // error) on getDashboard/getWorkspaceMembers must NOT log an authenticated user out.
      if (isAuthError(caught)) {
        clearAccessToken();
        router.push('/login');
      } else {
        setError(caught instanceof Error ? caught.message : t('errors.loadFailed'));
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshMembers(workspaceId: string) {
    setMemberData(await getWorkspaceMembers(workspaceId));
  }

  async function handleCreateWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsCreating(true);

    try {
      await createWorkspace({ name: workspaceName, defaultTimezone: timezone });
      setWorkspaceName('');
      await loadDashboard();
      window.dispatchEvent(new CustomEvent('splot:refresh-layout'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('errors.workspaceCreateFailed'));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleInviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setError(null);
    setInviteMessage(null);
    setIsInviting(true);

    try {
      const response = await inviteWorkspaceMember({ workspaceId: workspace.id, email: inviteEmail, role: inviteRole });
      setInviteEmail('');
      const inviteUrl = `${window.location.origin}/invitations/accept?token=${response.invitation.token}`;
      setInviteMessage({
        text: t('team.savedMessage'),
        link: inviteUrl,
      });
      await refreshMembers(workspace.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('errors.inviteFailed'));
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRoleChange(memberId: string, role: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setMemberError(null);
    setBusyMemberId(memberId);

    try {
      await updateWorkspaceMember({ workspaceId: workspace.id, memberId, role });
      await refreshMembers(workspace.id);
    } catch (caught) {
      setMemberError(caught instanceof Error ? caught.message : t('errors.roleUpdateFailed'));
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(memberId: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;

    setMemberError(null);
    setBusyMemberId(memberId);

    try {
      await removeWorkspaceMember({ workspaceId: workspace.id, memberId });
      await refreshMembers(workspace.id);
    } catch (caught) {
      setMemberError(caught instanceof Error ? caught.message : t('errors.removeMemberFailed'));
    } finally {
      setBusyMemberId(null);
    }
  }

  // Handle retry of failed posts directly from dashboard
  async function handleRetry(postId: string) {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;
    setRetryingPostId(postId);
    try {
      await retryScheduledPost(workspace.id, postId);
      // Reload dashboard metrics
      const dashRes = await getDashboard(workspace.id);
      setDashboardData(dashRes);
    } catch (err) {
      await alert(err instanceof Error ? err.message : t('errors.retryFailed'));
    } finally {
      setRetryingPostId(null);
    }
  }

  function handleLogout() {
    clearAccessToken();
    router.push('/login');
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);
  const canInvite = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'admin';
  const canManageMembers = canInvite;

  function isChecklistCompleted(checklist: any) {
    return checklist.workspace_created &&
           checklist.social_account_connected &&
           checklist.media_uploaded &&
           checklist.first_post_created &&
           checklist.first_post_scheduled;
  }

  if (isLoading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600">{t('loadingDashboard')}</p>
      </main>
    );
  }

  return (
    <div className="p-8">
      <div className="mx-auto grid max-w-6xl gap-6">
        
        {/* Simple Page Header */}
        <header className="flex flex-col gap-2 border-b border-slate-200 pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t('title')}</h1>
          <p className="text-sm text-slate-600">
            {t('welcome', { name: data?.user.name ?? '' })}
          </p>
        </header>

        {/* If no workspace exists, show setup screen */}
        {!activeWorkspace ? (
          <section className="mx-auto max-w-md w-full rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-6 shadow-sm mt-12">
            <div className="text-center mb-6">
              <span className="w-12 h-12 rounded-[14px] bg-[#F1E9FE] dark:bg-[#1C2340] flex items-center justify-center mx-auto p-2.5">
                <LogoMark size={26} />
              </span>
              <h2 className="text-xl font-bold text-slate-950 dark:text-white mt-3">{t('setup.welcomeTitle')}</h2>
              <p className="text-sm text-slate-500 mt-1">{t('setup.welcomeSubtitle')}</p>
            </div>

            <form onSubmit={handleCreateWorkspace} className="grid gap-4">
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                {t('setup.workspaceNameLabel')}
                <input
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                  minLength={2}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                  placeholder={t('setup.workspaceNamePlaceholder')}
                  required
                  value={workspaceName}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                {t('setup.timezoneLabel')}
                <input
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                  onChange={(event) => setTimezone(event.target.value)}
                  required
                  value={timezone}
                />
              </label>
              {error ? <p className="rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700">{error}</p> : null}
              <button
                className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2.5 font-bold text-white text-sm hover:brightness-105 disabled:opacity-50"
                disabled={isCreating}
                type="submit"
              >
                {isCreating ? t('setup.creating') : t('setup.getStarted')}
              </button>
            </form>
          </section>
        ) : (
          /* Main Workspace Dashboard View */
          <div className="grid gap-6">

            {/* Stat tiles — real counts pulled from dashboardData */}
            {dashboardData && (
              <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: t('queue.heading'), value: dashboardData.upcoming_posts.length },
                  { label: t('profiles.heading'), value: dashboardData.connected_accounts.filter((a) => a.status === 'connected').length },
                  { label: t('media.heading'), value: dashboardData.recent_media.length },
                  { label: t('failures.heading', { count: dashboardData.publishing_errors.length }).replace(/[\s(（][^)）]*[)）]\s*$/, ''), value: dashboardData.publishing_errors.length, danger: dashboardData.publishing_errors.length > 0 },
                ].map((tile) => (
                  <div key={tile.label} className="rounded-[16px] border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                    <div className="text-xs font-semibold text-slate-500 dark:text-[#7B82A8]">{tile.label}</div>
                    <div className={`mt-2 font-display text-[26px] font-bold ${tile.danger ? 'text-[#EF4444]' : 'text-slate-950 dark:text-white'}`}>{tile.value}</div>
                  </div>
                ))}
              </section>
            )}

            {/* Quick Actions Row */}
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Link href="/dashboard/content" className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-4 shadow-sm hover:shadow-md hover:border-violet-500/50 transition-all flex flex-col justify-between min-h-[100px]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('quickActions.contentStudio')}</span>
                <span className="text-sm font-bold text-slate-900 mt-2">{t('quickActions.createPost')} &rarr;</span>
              </Link>
              <Link href="/dashboard/media" className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-4 shadow-sm hover:shadow-md hover:border-violet-500/50 transition-all flex flex-col justify-between min-h-[100px]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('quickActions.mediaLibrary')}</span>
                <span className="text-sm font-bold text-slate-900 mt-2">{t('quickActions.uploadFile')} &rarr;</span>
              </Link>
              <Link href="/dashboard/social-accounts" className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-4 shadow-sm hover:shadow-md hover:border-violet-500/50 transition-all flex flex-col justify-between min-h-[100px]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('quickActions.socialAccounts')}</span>
                <span className="text-sm font-bold text-slate-900 mt-2">{t('quickActions.connectChannel')} &rarr;</span>
              </Link>
              <Link href="/dashboard/calendar" className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-4 shadow-sm hover:shadow-md hover:border-violet-500/50 transition-all flex flex-col justify-between min-h-[100px]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('quickActions.publishingCalendar')}</span>
                <span className="text-sm font-bold text-slate-900 mt-2">{t('quickActions.openCalendar')} &rarr;</span>
              </Link>
            </section>

            {/* Getting Started Checklist */}
            {dashboardData && (showChecklist || !isChecklistCompleted(dashboardData.onboarding_checklist)) && (
              <section className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-bold text-slate-950 uppercase tracking-wider">{t('checklist.heading')}</h2>
                  <button onClick={() => setShowChecklist(!showChecklist)} className="text-xs font-semibold text-slate-500 hover:text-slate-950 underline">
                    {showChecklist ? t('checklist.hide') : t('checklist.show')}
                  </button>
                </div>
                
                {showChecklist && (
                  <div className="grid gap-3 md:grid-cols-5 mt-4">
                    {[
                      { label: t('checklist.steps.createWorkspace'), done: dashboardData.onboarding_checklist.workspace_created },
                      { label: t('checklist.steps.connectProfile'), done: dashboardData.onboarding_checklist.social_account_connected, link: '/dashboard/social-accounts' },
                      { label: t('checklist.steps.uploadMedia'), done: dashboardData.onboarding_checklist.media_uploaded, link: '/dashboard/media' },
                      { label: t('checklist.steps.draftVariant'), done: dashboardData.onboarding_checklist.first_post_created, link: '/dashboard/content' },
                      { label: t('checklist.steps.schedulePost'), done: dashboardData.onboarding_checklist.first_post_scheduled, link: '/dashboard/scheduler' },
                    ].map((step, idx) => (
                      <div key={idx} className={`rounded-lg border p-4 flex flex-col justify-between min-h-[120px] ${
                        step.done ? 'bg-violet-50/40 dark:bg-violet-900/20 border-violet-200 dark:border-violet-800' : 'bg-slate-50/50 border-slate-200 dark:border-[#232A45]'
                      }`}>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                              step.done ? 'bg-violet-600 text-white' : 'bg-slate-200 text-slate-500'
                            }`}>
                              {step.done ? '✓' : idx + 1}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${step.done ? 'text-violet-700' : 'text-slate-400'}`}>
                              {step.done ? t('checklist.done') : t('checklist.pending')}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-semibold text-slate-900 leading-snug">{step.label}</p>
                        </div>
                        {!step.done && step.link && (
                          <Link href={step.link} className="mt-4 text-xs font-bold text-violet-700 hover:underline">
                            {t('checklist.start')} &rarr;
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Active Publishing Failures alert list */}
            {dashboardData && dashboardData.publishing_errors.length > 0 && (
              <section className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50/40 dark:bg-red-900/20 p-5 shadow-sm">
                <h2 className="text-base font-bold text-red-950 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  {t('failures.heading', { count: dashboardData.publishing_errors.length })}
                </h2>
                <div className="grid gap-3 mt-3">
                  {dashboardData.publishing_errors.map((err) => (
                    <div key={err.id} className="flex flex-col md:flex-row md:items-center justify-between p-3.5 bg-white dark:bg-[#151A2B] border border-red-100 rounded-xl shadow-sm">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          [{err.platform.toUpperCase()}] {err.title}
                        </p>
                        <p className="text-xs font-semibold text-red-700 mt-1 uppercase tracking-wider">
                          {err.errorCode} &bull; <span className="font-normal text-slate-500 normal-case">{err.errorMessage}</span>
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {t('failures.failedAt')}: {new Date(err.lastAttemptAt).toLocaleString(locale)}
                        </p>
                      </div>
                      <div className="mt-2 md:mt-0 flex gap-2">
                        <button
                          onClick={() => handleRetry(err.id)}
                          disabled={retryingPostId === err.id}
                          className="rounded bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-bold text-xs px-3.5 py-1.5 hover:brightness-105 disabled:opacity-50"
                        >
                          {retryingPostId === err.id ? t('failures.retrying') : tCommon('retry')}
                        </button>
                        <Link href={`/dashboard/scheduler`} className="rounded border border-slate-300 text-slate-700 font-bold text-xs px-3.5 py-1.5 hover:bg-slate-50 dark:hover:bg-[#232A45] flex items-center">
                          {t('failures.queueDetails')}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Split dashboard widgets layout */}
            <div className="grid gap-6 lg:grid-cols-3">
              
              {/* Main Column (2/3) */}
              <div className="lg:col-span-2 grid gap-6">
                
                {/* UPCOMING PUBLICATIONS QUEUE */}
                <section className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                    <h2 className="text-base font-bold text-slate-950">{t('queue.heading')}</h2>
                    <Link href="/dashboard/calendar" className="text-xs font-bold text-violet-700 hover:underline">
                      {t('quickActions.openCalendar')} &rarr;
                    </Link>
                  </div>

                  {!dashboardData || dashboardData.upcoming_posts.length === 0 ? (
                    <div className="text-center p-8 border border-dashed border-slate-200 rounded-lg">
                      <p className="text-sm font-medium text-slate-500">{t('queue.empty')}</p>
                      <Link href="/dashboard/scheduler" className="mt-3 inline-block rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-1.5 text-xs font-bold text-white hover:brightness-105">
                        {t('queue.scheduleVariant')}
                      </Link>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm text-slate-500">
                        <thead className="bg-slate-50 dark:bg-[#1C2340] text-[10px] uppercase font-bold text-slate-600 border-b border-slate-100">
                          <tr>
                            <th className="px-3 py-2.5">{t('queue.colSchedule')}</th>
                            <th className="px-3 py-2.5">{t('queue.colTitle')}</th>
                            <th className="px-3 py-2.5">{t('queue.colPlatform')}</th>
                            <th className="px-3 py-2.5">{t('queue.colStatus')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dashboardData.upcoming_posts.map((post) => (
                            <tr key={post.id} className="hover:bg-slate-50/40 text-xs">
                              <td className="px-3 py-3 font-semibold text-slate-900">
                                {new Date(post.scheduledAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
                              </td>
                              <td className="px-3 py-3 font-semibold text-slate-900 truncate max-w-[200px]" title={post.title}>
                                {post.title}
                              </td>
                              <td className="px-3 py-3 capitalize font-mono text-[10px] text-slate-600">
                                {post.platform}
                              </td>
                              <td className="px-3 py-3">
                                <span className={`inline-flex items-center rounded-full px-2 py-0.2 text-[9px] font-bold border ${
                                  post.status === 'retry_pending' ? 'bg-yellow-100 dark:bg-amber-900/40 text-yellow-800 dark:text-amber-300 border-yellow-200 dark:border-amber-800' : 'bg-slate-100 dark:bg-[#1C2340] text-slate-600 border-slate-200 dark:border-[#232A45]'
                                }`}>
                                  {post.status.replace('_', ' ')}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* RECENT MEDIA ASSETS */}
                <section className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                    <h2 className="text-base font-bold text-slate-950">{t('media.heading')}</h2>
                    <Link href="/dashboard/media" className="text-xs font-bold text-violet-700 hover:underline">
                      {t('media.manage')} &rarr;
                    </Link>
                  </div>

                  {!dashboardData || dashboardData.recent_media.length === 0 ? (
                    <div className="text-center p-8 border border-dashed border-slate-200 rounded-lg">
                      <p className="text-sm font-medium text-slate-500">{t('media.empty')}</p>
                      <Link href="/dashboard/media" className="mt-3 inline-block rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-1.5 text-xs font-bold text-white hover:brightness-105">
                        {t('media.upload')}
                      </Link>
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-3">
                      {dashboardData.recent_media.map((media) => (
                        <div key={media.id} className="rounded-lg border border-slate-200 p-1 bg-slate-50 flex flex-col justify-between overflow-hidden aspect-square relative group shadow-sm">
                          {media.type === 'video' ? (
                            <div className="flex-1 flex items-center justify-center bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-mono text-[9px] font-bold rounded">
                              {t('media.video')}
                            </div>
                          ) : (
                            <img src={media.fileUrl} alt={media.originalFilename} className="w-full h-full object-cover rounded" />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-r from-[#A855F7] to-[#EC4899]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2 text-center rounded">
                            <Link href="/dashboard/content" className="rounded bg-violet-600 text-white text-[9px] font-bold px-2 py-1 shadow hover:bg-violet-700">
                              {t('quickActions.createPost')}
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

              </div>

              {/* Sidebar Column (1/3) */}
              <div className="grid gap-6">
                
                {/* CONNECTED SOCIAL PROFILES */}
                <section className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                    <h2 className="text-base font-bold text-slate-950">{t('profiles.heading')}</h2>
                    <Link href="/dashboard/social-accounts" className="text-xs font-bold text-violet-700 hover:underline">
                      {t('profiles.manage')} &rarr;
                    </Link>
                  </div>

                  {!dashboardData || dashboardData.connected_accounts.length === 0 ? (
                    <div className="text-center py-6">
                      <p className="text-xs text-slate-500 font-medium">{t('profiles.empty')}</p>
                      <Link href="/dashboard/social-accounts" className="mt-2.5 inline-block text-xs font-bold text-violet-700 hover:underline">
                        {t('profiles.connect')}
                      </Link>
                    </div>
                  ) : (
                    <div className="grid gap-3.5">
                      {dashboardData.connected_accounts.map((acc) => (
                        <div key={acc.id} className="flex items-center justify-between text-xs border border-slate-100 rounded-lg p-2.5 bg-slate-50/50">
                          <div>
                            <p className="font-bold text-slate-900 leading-snug">{acc.name}</p>
                            <span className="text-[10px] uppercase font-mono text-slate-400 block mt-0.5">{acc.platform}</span>
                          </div>
                          <span className={`inline-flex items-center rounded-full px-2 py-0.2 text-[9px] font-bold border ${
                            acc.status === 'connected' ? 'bg-violet-100 text-violet-800 border-violet-200' : 'bg-red-100 text-red-800 border-red-200'
                          }`}>
                            {acc.status.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* WORKSPACE MEMBERS & TEAM SETTINGS */}
                <section className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-5 shadow-sm grid gap-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-950">{t('team.heading')}</h2>
                  </div>

                  {memberError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{memberError}</p> : null}

                  {memberData && memberData.members.length > 0 ? (
                    <ul className="grid gap-2.5">
                      {memberData.members.map((member) => {
                        const isSelf = member.user.id === data?.user.id;
                        const isBusy = busyMemberId === member.id;
                        const disableActions = !canManageMembers || isSelf || isBusy;

                        return (
                          <li className="flex items-center justify-between gap-2 border border-slate-100 rounded-lg p-2.5" key={member.id}>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 text-xs truncate">
                                {member.user.name}
                                {isSelf ? <span className="ml-1 text-[9px] text-slate-400 font-normal">{t('team.you')}</span> : null}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">{member.user.email}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <select
                                className="rounded border border-slate-300 px-1 py-0.5 text-[10px] font-semibold text-slate-700 bg-white"
                                disabled={disableActions}
                                onChange={(event) => handleRoleChange(member.id, event.target.value)}
                                value={member.role}
                              >
                                {memberRoles.map((role) => (
                                  <option key={role} value={role}>
                                    {t(`roles.${role}`)}
                                  </option>
                                ))}
                              </select>
                              {!isSelf && canManageMembers && (
                                <button
                                  className="text-[10px] font-bold text-red-700 hover:text-red-900 hover:underline disabled:opacity-40"
                                  disabled={disableActions}
                                  onClick={() => handleRemoveMember(member.id)}
                                  type="button"
                                >
                                  {t('team.remove')}
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 italic">{t('team.noMembers')}</p>
                  )}

                  {/* Team Invitation Form */}
                  <form className="border-t border-slate-100 pt-4 grid gap-3" onSubmit={handleInviteMember}>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                      {t('team.inviteMember')}
                      <input
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                        disabled={!canInvite}
                        onChange={(event) => setInviteEmail(event.target.value)}
                        placeholder={t('team.emailPlaceholder')}
                        required
                        type="email"
                        value={inviteEmail}
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                      {t('team.inviteRole')}
                      <select
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                        disabled={!canInvite}
                        onChange={(event) => setInviteRole(event.target.value)}
                        value={inviteRole}
                      >
                        {inviteRoles.map((role) => (
                          <option key={role} value={role}>
                            {t(`roles.${role}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    
                    {inviteMessage && (
                      <div className="rounded border border-violet-200 bg-violet-50 p-2.5 text-[11px] text-violet-800 break-all leading-normal">
                        <p>{inviteMessage.text}</p>
                        {inviteMessage.link && (
                          <a href={inviteMessage.link} target="_blank" rel="noreferrer" className="underline font-bold block mt-1">
                            {t('team.copyLink')} &rarr;
                          </a>
                        )}
                      </div>
                    )}

                    <button
                      className="rounded bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-bold text-xs py-2 hover:brightness-105 disabled:opacity-50"
                      disabled={!canInvite || isInviting}
                      type="submit"
                    >
                      {isInviting ? t('team.inviting') : t('team.sendInvitation')}
                    </button>
                  </form>
                </section>

                {/* WORKSPACES LIST & SWITCHING */}
                <section className="rounded-xl border border-slate-200 bg-white dark:bg-[#151A2B] p-5 shadow-sm grid gap-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-base font-bold text-slate-950">{t('workspaces.heading', { count: data?.workspaces.length || 0 })}</h2>
                  </div>
                  
                  {data && data.workspaces.length > 0 ? (
                    <ul className="grid gap-2">
                      {data.workspaces.map((ws) => (
                        <li key={ws.id} className="border border-slate-100 rounded-lg p-2.5 bg-slate-50/50 flex justify-between items-center text-xs">
                          <div>
                            <p className="font-bold text-slate-900">{ws.name}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{ws.defaultTimezone}</p>
                          </div>
                          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-bold text-violet-700 uppercase border border-violet-200/50">{t(`roles.${ws.role}`)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {/* Create workspace form */}
                  <form className="border-t border-slate-100 pt-4 grid gap-3" onSubmit={handleCreateWorkspace}>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                      {t('workspaces.newNameLabel')}
                      <input
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                        minLength={2}
                        onChange={(event) => setWorkspaceName(event.target.value)}
                        placeholder={t('workspaces.newNamePlaceholder')}
                        required
                        value={workspaceName}
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                      {t('workspaces.timezoneLabel')}
                      <input
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                        onChange={(event) => setTimezone(event.target.value)}
                        required
                        value={timezone}
                      />
                    </label>
                    {error ? <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded p-2">{error}</p> : null}
                    <button
                      className="rounded bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-bold text-xs py-2 hover:brightness-105 disabled:opacity-50"
                      disabled={isCreating}
                      type="submit"
                    >
                      {isCreating ? t('workspaces.creating') : t('workspaces.create')}
                    </button>
                  </form>
                </section>

              </div>
              
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
