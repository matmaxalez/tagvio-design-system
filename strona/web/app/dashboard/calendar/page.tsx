'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  isAuthError,
  getMe,
  getCalendar,
  getSocialAccounts,
  getScheduledPostDetails,
  updateScheduledPost,
  rescheduleScheduledPost,
  cancelScheduledPost,
  retryScheduledPost,
  publishScheduledPostNow,
  createSharedCalendar,
  deleteSharedCalendar,
  getSharedCalendars,
  revokeSharedCalendar,
  generateContentPlan,
  MeResponse,
  CalendarPost,
  SocialAccount,
  ScheduledPost,
  SharedCalendar,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';

type CalendarView = 'month' | 'week' | 'list';

export default function CalendarPage() {
  const router = useRouter();
  const { confirm } = useDialog();
  const t = useTranslations('Calendar');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [data, setData] = useState<MeResponse | null>(null);
  const [posts, setPosts] = useState<CalendarPost[]>([]);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Date tracking state
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  
  // Views and Filters state
  const [view, setView] = useState<CalendarView>('month');

  // Default to the timeline (list) view on mobile, where month/week grids don't fit.
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setView('list');
    }
  }, []);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  
  // Detail Drawer state
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [postDetails, setPostDetails] = useState<ScheduledPost | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  
  // Reschedule inline form
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleTimezone, setRescheduleTimezone] = useState<string>('Europe/Brussels');
  const [updatingPost, setUpdatingPost] = useState(false);
  const [draggedPostId, setDraggedPostId] = useState<string | null>(null);

  // Shared client calendar links
  const [sharedCalendars, setSharedCalendars] = useState<SharedCalendar[]>([]);
  const [shareName, setShareName] = useState(t('share.defaultName'));
  const [sharePassword, setSharePassword] = useState('');
  const [shareExpiresAt, setShareExpiresAt] = useState('');
  const [newShareUrl, setNewShareUrl] = useState<string | null>(null);
  const [sharingBusy, setSharingBusy] = useState(false);

  // Global Alerts
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // AI content plan wizard state
  const [planOpen, setPlanOpen] = useState(false);
  const [planStartDate, setPlanStartDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [planThemes, setPlanThemes] = useState('');
  const [planPostsPerWeek, setPlanPostsPerWeek] = useState(3);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const publishRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void loadInitialData();
    // Clear the post-publish refresh timer on unmount so it can't fire and setState
    // on an unmounted component.
    return () => {
      if (publishRefreshTimer.current) clearTimeout(publishRefreshTimer.current);
    };
  }, []);

  useEffect(() => {
    if (pickActiveWorkspace(data?.workspaces)) {
      void fetchCalendarPosts();
    }
  }, [currentDate, view, selectedPlatform, selectedStatus, selectedAccountId, data]);

  async function loadInitialData() {
    try {
      setLoading(true);
      const meData = await getMe();
      setData(meData);

      const activeWorkspace = pickActiveWorkspace(meData.workspaces);
      if (activeWorkspace) {
        const [accountsRes, sharesRes] = await Promise.all([
          getSocialAccounts(activeWorkspace.id),
          getSharedCalendars(activeWorkspace.id),
        ]);
        setSocialAccounts(accountsRes.accounts);
        setSharedCalendars(sharesRes.shares);
      }
    } catch (err) {
      // Redirect to login only on a genuine 401; a transient error on a secondary
      // endpoint must not bounce an authenticated user out of the app.
      if (isAuthError(err)) {
        router.push('/login');
      } else {
        setGlobalError(t('toast.initFailed'));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateContentPlan() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    const themes = planThemes.split(',').map((t) => t.trim()).filter(Boolean);
    if (!activeWorkspace || themes.length === 0) return;

    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await generateContentPlan(activeWorkspace.id, {
        startDate: planStartDate,
        themes,
        postsPerWeek: planPostsPerWeek,
      });
      setSuccessMessage(t('plan.success', { count: res.created }));
      setPlanOpen(false);
      setPlanThemes('');
    } catch (err) {
      setPlanError(t('plan.error'));
    } finally {
      setPlanLoading(false);
    }
  }

  async function fetchCalendarPosts() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    try {
      // Calculate date bounds based on active view
      let from: string | undefined;
      let to: string | undefined;

      if (view === 'month') {
        const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
        const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59, 999);
        from = startOfMonth.toISOString();
        to = endOfMonth.toISOString();
      } else if (view === 'week') {
        const days = getDaysInWeek(currentDate);
        const startOfWeek = days[0];
        const endOfWeek = new Date(days[6]);
        endOfWeek.setHours(23, 59, 59, 999);
        from = startOfWeek.toISOString();
        to = endOfWeek.toISOString();
      }

      const res = await getCalendar(activeWorkspace.id, {
        from,
        to,
        platform: selectedPlatform || undefined,
        status: selectedStatus || undefined,
        socialAccountId: selectedAccountId || undefined,
      });

      setPosts(res.posts);
    } catch (err) {
      setGlobalError(t('toast.fetchFailed'));
    }
  }

  // Handle post details fetch when selecting a card
  async function selectPost(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setSelectedPostId(id);
    setLoadingDetails(true);
    setGlobalError(null);
    setSuccessMessage(null);
    setPostDetails(null);

    try {
      const res = await getScheduledPostDetails(activeWorkspace.id, id);
      setPostDetails(res.post);
      
      // Seed rescheduling form fields
      const dateLocal = new Date(res.post.scheduledAt);
      // Format to datetime-local expected format: YYYY-MM-DDTHH:MM
      const offset = dateLocal.getTimezoneOffset();
      const adjustedDate = new Date(dateLocal.getTime() - offset * 60 * 1000);
      setRescheduleDate(adjustedDate.toISOString().slice(0, 16));
      setRescheduleTimezone(res.post.timezone);
    } catch (err) {
      setGlobalError(t('toast.detailsFailed'));
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleRescheduleSubmit(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedPostId || !rescheduleDate) return;

    setUpdatingPost(true);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      const isoDate = new Date(rescheduleDate).toISOString();
      await updateScheduledPost(activeWorkspace.id, selectedPostId, {
        scheduledAt: isoDate,
        timezone: rescheduleTimezone,
      });

      setSuccessMessage(t('toast.rescheduleSuccess'));
      await selectPost(selectedPostId); // Refresh details
      await fetchCalendarPosts(); // Refresh calendar view
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.rescheduleFailed'));
    } finally {
      setUpdatingPost(false);
    }
  }

  async function handleDropOnDate(day: Date) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    // Capture synchronously before any await — onDragEnd may clear draggedPostId
    const postId = draggedPostId;
    if (!activeWorkspace || !postId || updatingPost) return;

    const draggedPost = posts.find((post) => post.id === postId);
    if (!draggedPost) return;

    const originalDate = new Date(draggedPost.scheduledAt);
    const nextDate = new Date(day);
    nextDate.setHours(originalDate.getHours(), originalDate.getMinutes(), 0, 0);

    setUpdatingPost(true);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await rescheduleScheduledPost(activeWorkspace.id, postId, {
        scheduledAt: nextDate.toISOString(),
        timezone: draggedPost.timezone,
      });
      setSuccessMessage(t('toast.moved'));
      await fetchCalendarPosts();
      if (selectedPostId === postId) {
        await selectPost(postId);
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.dragFailed'));
    } finally {
      setDraggedPostId(null);
      setUpdatingPost(false);
    }
  }

  async function handleCreateShare(event: FormEvent) {
    event.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setSharingBusy(true);
    setGlobalError(null);
    setSuccessMessage(null);
    setNewShareUrl(null);

    try {
      const res = await createSharedCalendar(activeWorkspace.id, {
        name: shareName,
        password: sharePassword || undefined,
        expiresAt: shareExpiresAt ? new Date(shareExpiresAt).toISOString() : undefined,
      });
      const origin = window.location.origin;
      const url = `${origin}/public/calendar?token=${encodeURIComponent(res.share.token || '')}`;
      setNewShareUrl(url);
      setSharedCalendars((current) => [res.share, ...current]);
      setSharePassword('');
      setSuccessMessage(t('toast.shareCreated'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.shareCreateFailed'));
    } finally {
      setSharingBusy(false);
    }
  }

  async function handleRevokeShare(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setSharingBusy(true);
    setGlobalError(null);

    try {
      const res = await revokeSharedCalendar(activeWorkspace.id, id);
      setSharedCalendars((current) => current.map((share) => (share.id === id ? res.share : share)));
      setSuccessMessage(t('toast.shareRevoked'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.shareRevokeFailed'));
    } finally {
      setSharingBusy(false);
    }
  }

  async function handleDeleteShare(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setSharingBusy(true);
    setGlobalError(null);

    try {
      await deleteSharedCalendar(activeWorkspace.id, id);
      setSharedCalendars((current) => current.filter((share) => share.id !== id));
      setSuccessMessage(t('toast.shareDeleted'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.shareDeleteFailed'));
    } finally {
      setSharingBusy(false);
    }
  }

  function copyShareLink(share: SharedCalendar) {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;
    const url = `${origin}/public/calendar?token=${encodeURIComponent(share.token || '')}`;
    void navigator.clipboard.writeText(url);
    setSuccessMessage(t('toast.linkCopied'));
  }

  async function handleCancelPost() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedPostId) return;

    if (!(await confirm(t('confirm.cancelPost'), { danger: true, confirmText: t('confirm.cancelPostConfirm'), cancelText: t('confirm.cancelPostCancel') }))) return;

    setUpdatingPost(true);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await cancelScheduledPost(activeWorkspace.id, selectedPostId);
      setSuccessMessage(t('toast.postCancelled'));
      await selectPost(selectedPostId); // Refresh details
      await fetchCalendarPosts(); // Refresh calendar view
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.cancelFailed'));
    } finally {
      setUpdatingPost(false);
    }
  }

  async function handleRetryPost() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedPostId) return;

    setUpdatingPost(true);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await retryScheduledPost(activeWorkspace.id, selectedPostId);
      setSuccessMessage(t('toast.retryQueued'));
      await selectPost(selectedPostId); // Refresh details
      await fetchCalendarPosts(); // Refresh calendar view
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.retryFailed'));
    } finally {
      setUpdatingPost(false);
    }
  }

  async function handlePublishNow() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedPostId) return;

    if (!(await confirm(t('confirm.publishNow')))) return;

    setUpdatingPost(true);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      const postId = selectedPostId; // capture for the deferred refresh
      await publishScheduledPostNow(activeWorkspace.id, postId);
      setSuccessMessage(t('toast.publishTriggered'));
      if (publishRefreshTimer.current) clearTimeout(publishRefreshTimer.current);
      publishRefreshTimer.current = setTimeout(async () => {
        await selectPost(postId);
        await fetchCalendarPosts();
      }, 1000);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('toast.publishFailed'));
    } finally {
      setUpdatingPost(false);
    }
  }

  // Date Navigations
  function handlePrev() {
    if (view === 'month') {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    } else if (view === 'week') {
      const nextDate = new Date(currentDate);
      nextDate.setDate(currentDate.getDate() - 7);
      setCurrentDate(nextDate);
    }
  }

  function handleNext() {
    if (view === 'month') {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    } else if (view === 'week') {
      const nextDate = new Date(currentDate);
      nextDate.setDate(currentDate.getDate() + 7);
      setCurrentDate(nextDate);
    }
  }

  function handleToday() {
    setCurrentDate(new Date());
  }

  // Utility helpers to compute calendars grid
  function getDaysInMonthGrid(year: number, month: number) {
    const firstDayOfMonth = new Date(year, month, 1);
    let startOffset = firstDayOfMonth.getDay() - 1;
    if (startOffset < 0) startOffset = 6; // Sunday is 6

    const gridStart = new Date(firstDayOfMonth);
    gridStart.setDate(gridStart.getDate() - startOffset);

    const days: Date[] = [];
    for (let i = 0; i < 42; i++) {
      days.push(new Date(gridStart));
      gridStart.setDate(gridStart.getDate() + 1);
    }
    return days;
  }

  function getDaysInWeek(date: Date) {
    const current = new Date(date);
    const day = current.getDay();
    const diff = current.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(current.setDate(diff));

    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      days.push(new Date(monday));
      monday.setDate(monday.getDate() + 1);
    }
    return days;
  }

  function getStatusBadgeClass(status: string) {
    switch (status) {
      case 'published':
        return 'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-900/40 dark:text-violet-300 dark:border-violet-800';
      case 'publishing':
        return 'bg-blue-100 text-blue-800 border-blue-200 animate-pulse dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800';
      case 'cancelled':
        return 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-[#1C2340] dark:text-[#A6ADCC] dark:border-[#2A3050]';
      case 'retry_pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800';
      default:
        return 'bg-yellow-50 text-yellow-700 border-yellow-100 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800';
    }
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);

  // Compute month days and month name
  const monthName = currentDate.toLocaleString(locale, { month: 'long', year: 'numeric' });
  const monthDays = getDaysInMonthGrid(currentDate.getFullYear(), currentDate.getMonth());
  const weekDays = getDaysInWeek(currentDate);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 dark:bg-[#070B1A]">
        <p className="mx-auto max-w-7xl text-sm text-slate-600 dark:text-[#A6ADCC]">{t('loadingWorkspace')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-8 dark:bg-[#070B1A]">
      <div className="mx-auto grid max-w-7xl gap-6">

        {/* Header toolbar */}
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-center md:justify-between dark:border-[#232A45]">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setPlanOpen(true)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 text-center dark:border-[#2A3050] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]"
            >
              {t('planMonthAi')}
            </button>
            <Link
              href="/dashboard/scheduler"
              className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105 text-center"
            >
              {t('createPostQueue')}
            </Link>
          </div>
        </header>

        {planOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-[#151A2B]">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('plan.title')}</h3>
                <button onClick={() => setPlanOpen(false)} className="text-slate-400 hover:text-slate-700 dark:text-[#A6ADCC] dark:hover:text-[#F5F7FF]">✕</button>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
                {t('plan.description')}
              </p>

              <label className="mt-4 grid gap-1.5 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                {t('plan.startDate')}
                <input
                  type="date"
                  value={planStartDate}
                  onChange={(e) => setPlanStartDate(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                />
              </label>

              <label className="mt-3 grid gap-1.5 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                {t('plan.themes')}
                <input
                  type="text"
                  value={planThemes}
                  onChange={(e) => setPlanThemes(e.target.value)}
                  placeholder={t('plan.themesPlaceholder')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                />
              </label>

              <label className="mt-3 grid gap-1.5 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                {t('plan.postsPerWeek')}
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={planPostsPerWeek}
                  onChange={(e) => setPlanPostsPerWeek(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                />
              </label>

              {planError && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{planError}</p>}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => setPlanOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A3050] dark:bg-[#151A2B] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]"
                >
                  {tCommon('cancel')}
                </button>
                <button
                  onClick={handleGenerateContentPlan}
                  disabled={planLoading || planThemes.trim().length === 0}
                  className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105 disabled:opacity-50"
                >
                  {planLoading ? t('plan.generating') : t('plan.generate')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Global Notifications */}
        {successMessage && (
          <div className="rounded-lg bg-violet-50 border border-violet-200 p-4 text-sm text-violet-800 flex justify-between dark:bg-violet-900/30 dark:border-violet-800 dark:text-violet-300">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="font-semibold hover:text-violet-950 dark:hover:text-violet-100">✕</button>
          </div>
        )}
        {globalError && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex justify-between dark:bg-red-900/30 dark:border-red-800 dark:text-red-300">
            <span>{globalError}</span>
            <button onClick={() => setGlobalError(null)} className="font-semibold hover:text-red-950 dark:hover:text-red-100">✕</button>
          </div>
        )}

        {/* Filters and Nav Control Toolbar */}
        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between dark:border-[#232A45] dark:bg-[#151A2B]">

          {/* Calendar Views & Date navigators */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 dark:border-[#232A45] dark:bg-[#1C2340]">
              {(['month', 'week', 'list'] as CalendarView[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                    v !== 'list' ? 'hidden sm:inline-block' : ''
                  } ${
                    view === v
                      ? 'bg-white text-slate-950 shadow-sm border border-slate-200/50 dark:bg-[#151A2B] dark:text-[#F5F7FF] dark:border-[#2A3050]/50'
                      : 'text-slate-500 hover:text-slate-950 dark:text-[#A6ADCC] dark:hover:text-[#F5F7FF]'
                  }`}
                >
                  {t(`views.${v}`)}
                </button>
              ))}
            </div>

            {view !== 'list' && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handlePrev}
                  className="rounded border border-slate-200 px-2.5 py-1.5 text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 dark:border-[#232A45] dark:bg-[#151A2B] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]"
                >
                  &larr;
                </button>
                <button
                  onClick={handleToday}
                  className="rounded border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 dark:border-[#232A45] dark:bg-[#151A2B] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]"
                >
                  {t('today')}
                </button>
                <button
                  onClick={handleNext}
                  className="rounded border border-slate-200 px-2.5 py-1.5 text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 dark:border-[#232A45] dark:bg-[#151A2B] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]"
                >
                  &rarr;
                </button>
              </div>
            )}
            
            {view !== 'list' && (
              <span className="text-sm font-bold text-slate-800 ml-1">
                {view === 'month' ? monthName : t('weekOf', { date: weekDays[0].toLocaleDateString(locale) })}
              </span>
            )}
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white text-slate-700 font-medium"
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
            >
              <option value="">{t('allPlatforms')}</option>
              <option value="youtube">YouTube</option>
              <option value="facebook">Facebook</option>
              <option value="instagram">Instagram</option>
              <option value="tiktok">TikTok</option>
            </select>

            <select
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white text-slate-700 font-medium"
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
            >
              <option value="">{t('allAccounts')}</option>
              {socialAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.platform.toUpperCase()})
                </option>
              ))}
            </select>

            <select
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white text-slate-700 font-medium"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="">{t('allStatuses')}</option>
              <option value="scheduled">{t('status.scheduled')}</option>
              <option value="publishing">{t('status.publishing')}</option>
              <option value="published">{t('status.published')}</option>
              <option value="failed">{t('status.failed')}</option>
              <option value="cancelled">{t('status.cancelled')}</option>
              <option value="retry_pending">{t('status.retry_pending')}</option>
            </select>
          </div>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">{t('share.title')}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {t('share.description')}
              </p>
            </div>

            <form onSubmit={handleCreateShare} className="grid gap-2 sm:grid-cols-[180px_180px_180px_auto]">
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                value={shareName}
                onChange={(event) => setShareName(event.target.value)}
                placeholder={t('share.namePlaceholder')}
                required
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                value={sharePassword}
                onChange={(event) => setSharePassword(event.target.value)}
                placeholder={t('share.passwordPlaceholder')}
                type="password"
              />
              <input
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                value={shareExpiresAt}
                onChange={(event) => setShareExpiresAt(event.target.value)}
                type="datetime-local"
              />
              <button
                className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                disabled={sharingBusy}
              >
                {t('share.createLink')}
              </button>
            </form>
          </div>

          {newShareUrl && (
            <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-3 text-xs text-violet-900">
              <span className="font-semibold">{t('share.newLink')}</span>
              <a className="break-all underline" href={newShareUrl} target="_blank" rel="noreferrer">
                {newShareUrl}
              </a>
            </div>
          )}

          {sharedCalendars.length > 0 && (
            <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {sharedCalendars.map((share) => (
                <div key={share.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-950">{share.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {share.passwordProtected ? t('share.passwordProtected') : t('share.noPassword')}
                        {share.expiresAt ? ` / ${t('share.expires', { date: new Date(share.expiresAt).toLocaleDateString(locale) })}` : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {t('share.created', { date: share.createdAt ? new Date(share.createdAt).toLocaleDateString(locale) : '—' })}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      share.active ? 'bg-violet-100 text-violet-700' : 'bg-slate-200 text-slate-500'
                    }`}>
                      {share.active ? t('share.active') : t('share.revoked')}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {share.active && (
                      <button
                        type="button"
                        onClick={() => copyShareLink(share)}
                        className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
                        disabled={sharingBusy}
                      >
                        {t('share.copyLink')}
                      </button>
                    )}
                    {share.active && (
                      <button
                        type="button"
                        onClick={() => handleRevokeShare(share.id)}
                        className="rounded border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-700 disabled:opacity-60"
                        disabled={sharingBusy}
                      >
                        {t('share.revoke')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteShare(share.id)}
                      className="rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 disabled:opacity-60"
                      disabled={sharingBusy}
                    >
                      {tCommon('delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Content Views */}
        <div className="grid gap-6 lg:grid-cols-4 items-start">
          
          {/* Main Calendar View Area */}
          <div className="lg:col-span-3">
            
            {/* MONTH VIEW */}
            {view === 'month' && (
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-xs font-bold text-slate-700 py-3 uppercase tracking-wider">
                  <div>{t('weekdays.mon')}</div>
                  <div>{t('weekdays.tue')}</div>
                  <div>{t('weekdays.wed')}</div>
                  <div>{t('weekdays.thu')}</div>
                  <div>{t('weekdays.fri')}</div>
                  <div>{t('weekdays.sat')}</div>
                  <div>{t('weekdays.sun')}</div>
                </div>

                <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                  {monthDays.map((day, idx) => {
                    const isCurrentMonth = day.getMonth() === currentDate.getMonth();
                    const dayPosts = posts.filter(
                      (p) => new Date(p.scheduledAt).toDateString() === day.toDateString()
                    );
                    
                    return (
                      <div
                        key={idx}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => handleDropOnDate(day)}
                        className={`min-h-[110px] p-2 flex flex-col justify-between hover:bg-slate-50/50 transition-colors ${
                          isCurrentMonth ? 'bg-white' : 'bg-slate-50/30 text-slate-400'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className={`text-xs font-bold ${
                            day.toDateString() === new Date().toDateString()
                              ? 'bg-violet-600 text-white rounded-full px-1.5 py-0.5'
                              : isCurrentMonth ? 'text-slate-900' : 'text-slate-400'
                          }`}>
                            {day.getDate()}
                          </span>
                          {dayPosts.length > 0 && (
                            <span className="text-[10px] font-bold text-slate-500">
                              {t('postsCount', { count: dayPosts.length })}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 flex flex-col gap-1 overflow-y-auto max-h-[75px] scrollbar-thin">
                          {dayPosts.map((post) => (
                            <button
                              key={post.id}
                              draggable={post.status === 'scheduled' || post.status === 'retry_pending'}
                              onDragStart={() => setDraggedPostId(post.id)}
                              onDragEnd={() => setDraggedPostId(null)}
                              onClick={() => selectPost(post.id)}
                              className={`w-full text-left rounded border px-1.5 py-0.5 text-[10px] font-medium truncate block transition-shadow hover:shadow-sm ${
                                getStatusBadgeClass(post.status)
                              }`}
                            >
                              <span className="font-bold">
                                {new Date(post.scheduledAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                              </span>{' '}
                              [{post.platform.toUpperCase()}] {post.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* WEEK VIEW */}
            {view === 'week' && (
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="grid grid-cols-7 divide-x divide-slate-100">
                  {weekDays.map((day, idx) => {
                    const dayPosts = posts.filter(
                      (p) => new Date(p.scheduledAt).toDateString() === day.toDateString()
                    );
                    const isToday = day.toDateString() === new Date().toDateString();

                    return (
                      <div
                        key={idx}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => handleDropOnDate(day)}
                        className="min-h-[400px] flex flex-col bg-white"
                      >
                        <div className={`p-3 text-center border-b border-slate-100 flex flex-col gap-1 ${
                          isToday ? 'bg-violet-50/50' : 'bg-slate-50/50'
                        }`}>
                          <span className={`text-xs font-bold uppercase tracking-wider ${
                            isToday ? 'text-violet-700' : 'text-slate-500'
                          }`}>
                            {day.toLocaleString(locale, { weekday: 'short' })}
                          </span>
                          <span className={`text-lg font-bold mx-auto flex items-center justify-center w-7 h-7 rounded-full ${
                            isToday ? 'bg-violet-600 text-white' : 'text-slate-900'
                          }`}>
                            {day.getDate()}
                          </span>
                        </div>

                        <div className="flex-1 p-2 flex flex-col gap-1.5 overflow-y-auto max-h-[480px]">
                          {dayPosts.map((post) => (
                            <button
                              key={post.id}
                              draggable={post.status === 'scheduled' || post.status === 'retry_pending'}
                              onDragStart={() => setDraggedPostId(post.id)}
                              onDragEnd={() => setDraggedPostId(null)}
                              onClick={() => selectPost(post.id)}
                              className={`w-full text-left rounded-lg border p-2 text-xs transition-all hover:shadow-sm ${
                                getStatusBadgeClass(post.status)
                              }`}
                            >
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-bold">
                                  {new Date(post.scheduledAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <span className="uppercase text-[9px] font-mono tracking-wider bg-white/60 px-1 rounded border">
                                  {post.platform}
                                </span>
                              </div>
                              <p className="font-semibold text-slate-900 truncate">{post.title}</p>
                              <p className="text-[10px] text-slate-500 mt-0.5 truncate">{post.socialAccountName}</p>
                            </button>
                          ))}
                          {dayPosts.length === 0 && (
                            <span className="text-[10px] text-slate-400 italic text-center mt-4">{t('empty')}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LIST VIEW */}
            {view === 'list' && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-slate-950 mb-4">{t('list.title')}</h2>
                {posts.length === 0 ? (
                  <div className="text-center p-8 border border-dashed border-slate-200 rounded-lg">
                    <p className="text-sm font-medium text-slate-900">{t('list.empty')}</p>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {posts.map((post) => (
                      <div
                        key={post.id}
                        onClick={() => selectPost(post.id)}
                        className="flex flex-col md:flex-row md:items-center justify-between p-3.5 border border-slate-100 rounded-xl hover:bg-slate-50/50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-2.5 h-2.5 rounded-full ${
                            post.status === 'published' ? 'bg-violet-500' :
                            post.status === 'publishing' ? 'bg-blue-500 animate-pulse' :
                            post.status === 'failed' ? 'bg-red-500' : 'bg-yellow-500'
                          }`} />
                          <div>
                            <p className="font-semibold text-slate-900">{post.title}</p>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                              {post.socialAccountName} &bull; <span className="capitalize">{post.platform}</span>
                            </p>
                          </div>
                        </div>

                        <div className="mt-2 md:mt-0 text-left md:text-right">
                          <p className="text-xs font-semibold text-slate-900">
                            {new Date(post.scheduledAt).toLocaleString(locale)}
                          </p>
                          <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.2 text-[10px] font-bold ${
                            getStatusBadgeClass(post.status)
                          }`}>
                            {t(`status.${post.status}`)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SIDEBAR DETAIL DRAWER */}
          <div className="lg:col-span-1 rounded-xl border border-slate-200 bg-white p-5 shadow-sm min-h-[450px]">
            <h2 className="text-lg font-bold text-slate-950 border-b border-slate-100 pb-3">{t('details.title')}</h2>

            {loadingDetails && (
              <p className="text-xs text-slate-400 italic mt-6">{t('details.loading')}</p>
            )}

            {!selectedPostId && !loadingDetails && (
              <div className="text-center mt-12">
                <p className="text-sm font-medium text-slate-400">{t('details.noSelection')}</p>
                <p className="text-xs text-slate-400 mt-1">{t('details.noSelectionHint')}</p>
              </div>
            )}

            {selectedPostId && postDetails && !loadingDetails && (
              <div className="mt-4 grid gap-5">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('details.fieldTitle')}</label>
                  <p className="text-sm font-semibold text-slate-950 mt-0.5 leading-snug">{postDetails.contentItem?.title}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('details.platform')}</label>
                    <p className="text-xs font-semibold capitalize text-slate-800 mt-0.5">{postDetails.platform}</p>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('details.account')}</label>
                    <p className="text-xs font-semibold text-slate-800 mt-0.5 truncate" title={postDetails.socialAccount?.name || ''}>
                      {postDetails.socialAccount?.name}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t('details.status')}</label>
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold mt-1 ${
                    getStatusBadgeClass(postDetails.status)
                  }`}>
                    {t(`status.${postDetails.status}`)}
                  </span>
                </div>

                {/* Diagnostics Panel for errors & retry counts */}
                {(postDetails.status === 'failed' || postDetails.status === 'retry_pending') && (
                  <div className="rounded-lg border border-red-200 bg-red-50/50 p-3 text-xs text-red-800">
                    <p className="font-bold uppercase text-[9px] tracking-wider mb-1">{t('details.diagnostics')}</p>
                    <p className="font-semibold">{postDetails.errorCode || 'UNKNOWN_ERROR'}</p>
                    <p className="mt-0.5 font-medium leading-relaxed">{postDetails.errorMessage || t('details.noErrorLogs')}</p>
                    {postDetails.status === 'retry_pending' && (
                      <p className="mt-2 font-bold text-amber-700">
                        {t('details.retryAttempt', { attempts: postDetails.publishAttempts })}
                      </p>
                    )}
                  </div>
                )}

                {postDetails.status === 'published' && postDetails.externalUrl && (
                  <a
                    href={postDetails.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex justify-center rounded-md bg-violet-50 border border-violet-200 px-3 py-2 text-xs font-bold text-violet-800 hover:bg-violet-100"
                  >
                    {t('details.viewPublishedLink')} &rarr;
                  </a>
                )}

                {/* Rescheduling Form */}
                {(postDetails.status === 'scheduled' || postDetails.status === 'retry_pending') && (
                  <form onSubmit={handleRescheduleSubmit} className="border-t border-slate-100 pt-4 grid gap-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">{t('details.reschedule')}</label>
                    <input
                      type="datetime-local"
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      required
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        className="rounded-md border border-slate-300 px-2 py-1 text-[10px] w-2/3"
                        value={rescheduleTimezone}
                        onChange={(e) => setRescheduleTimezone(e.target.value)}
                        required
                        placeholder={t('details.timezonePlaceholder')}
                      />
                      <button
                        type="submit"
                        disabled={updatingPost}
                        className="rounded-md bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-bold text-[10px] px-3 py-1 flex-1 hover:brightness-105 disabled:opacity-50"
                      >
                        {updatingPost ? t('details.saving') : t('details.rescheduleButton')}
                      </button>
                    </div>
                  </form>
                )}

                {/* Action buttons */}
                <div className="border-t border-slate-100 pt-4 flex flex-col gap-2">
                  {(postDetails.status === 'scheduled' || postDetails.status === 'retry_pending') && (
                    <>
                      <button
                        onClick={handlePublishNow}
                        disabled={updatingPost}
                        className="w-full rounded-md bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-bold text-xs py-2 hover:brightness-105 disabled:opacity-50"
                      >
                        {t('details.publishNow')}
                      </button>
                      <button
                        onClick={handleCancelPost}
                        disabled={updatingPost}
                        className="w-full rounded-md border border-red-200 text-red-700 font-bold text-xs py-2 hover:bg-red-50 disabled:opacity-50"
                      >
                        {t('details.cancelPublication')}
                      </button>
                    </>
                  )}
                  {postDetails.status === 'failed' && (
                    <>
                      <button
                        onClick={handlePublishNow}
                        disabled={updatingPost}
                        className="w-full rounded-md bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-bold text-xs py-2 hover:brightness-105"
                      >
                        {t('details.forcePublishNow')}
                      </button>
                      <button
                        onClick={handleRetryPost}
                        disabled={updatingPost}
                        className="w-full rounded-md border border-slate-300 text-slate-700 font-bold text-xs py-2 hover:bg-slate-50"
                      >
                        {t('details.retryPublication')}
                      </button>
                    </>
                  )}
                  <Link
                    href={`/dashboard/content`}
                    className="w-full rounded-md border border-slate-200 text-slate-700 font-bold text-xs py-2 hover:bg-slate-50 text-center"
                  >
                    {t('details.openInContentStudio')}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </main>
  );
}
