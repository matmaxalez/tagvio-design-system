'use client';

import { useRouter } from 'next/navigation';
import { Fragment, FormEvent, useEffect, useState } from 'react';
import {
  isAuthError,
  getMe,
  getContentItems,
  getScheduledPosts,
  schedulePost,
  cancelScheduledPost,
  retryScheduledPost,
  publishScheduledPostNow,
  bulkCancelScheduledPosts,
  getEvergreenRules,
  createEvergreenRule,
  pauseEvergreenRule,
  resumeEvergreenRule,
  archiveEvergreenRule,
  getEvergreenRuleHistory,
  getSocialAccounts,
  getQueueSlots,
  addQueueSlot,
  removeQueueSlot,
  getBestTimeToPost,
  MeResponse,
  ContentItem,
  ScheduledPost,
  EvergreenRule,
  EvergreenRuleHistoryEntry,
  SocialAccount,
  QueueSlot,
  BestTimeSlot,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';
import { useTranslations, useLocale } from 'next-intl';

export default function SchedulerDashboardPage() {
  const router = useRouter();
  const { confirm } = useDialog();
  const t = useTranslations('Scheduler');
  const tCommon = useTranslations('Common');
  const locale = useLocale();

  const WEEKDAY_LABELS = [
    t('weekday.sun'),
    t('weekday.mon'),
    t('weekday.tue'),
    t('weekday.wed'),
    t('weekday.thu'),
    t('weekday.fri'),
    t('weekday.sat'),
  ];
  const WEEKDAY_NAMES = [
    t('weekdayShort.sun'),
    t('weekdayShort.mon'),
    t('weekdayShort.tue'),
    t('weekdayShort.wed'),
    t('weekdayShort.thu'),
    t('weekdayShort.fri'),
    t('weekdayShort.sat'),
  ];

  const STATUS_KEYS = ['scheduled', 'publishing', 'published', 'failed', 'cancelled', 'retry_pending'];
  const statusLabel = (status: string) =>
    STATUS_KEYS.includes(status) ? t(`status.${status}`) : status.replace('_', ' ');
  const RULE_STATUS_KEYS = ['active', 'paused', 'archived'];
  const ruleStatusLabel = (status: string) =>
    RULE_STATUS_KEYS.includes(status) ? t(`ruleStatus.${status}`) : status;
  const [data, setData] = useState<MeResponse | null>(null);
  const [scheduledList, setScheduledList] = useState<ScheduledPost[]>([]);
  const [draftsList, setDraftsList] = useState<ContentItem[]>([]);
  const [evergreenRules, setEvergreenRules] = useState<EvergreenRule[]>([]);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [historyByRule, setHistoryByRule] = useState<Record<string, EvergreenRuleHistoryEntry[]>>({});
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
  const [queueSlots, setQueueSlots] = useState<QueueSlot[]>([]);
  const [slotAccountId, setSlotAccountId] = useState('');
  const [slotDay, setSlotDay] = useState('1');
  const [slotTime, setSlotTime] = useState('10:00');
  const [savingSlot, setSavingSlot] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Bulk selection
  const [selectedPostIds, setSelectedPostIds] = useState<Set<string>>(new Set());
  const [bulkCancelling, setBulkCancelling] = useState(false);

  // Scheduling Modal State
  const [showModal, setShowModal] = useState(false);
  const [selectedContentId, setSelectedContentId] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [scheduledAtInput, setScheduledAtInput] = useState('');
  const [timezone, setTimezone] = useState('Europe/Brussels');
  const [evergreenContentId, setEvergreenContentId] = useState('');
  const [evergreenVariantId, setEvergreenVariantId] = useState('');
  const [evergreenIntervalDays, setEvergreenIntervalDays] = useState('30');
  const [evergreenNextRunAt, setEvergreenNextRunAt] = useState('');
  const [evergreenMaxRuns, setEvergreenMaxRuns] = useState('');
  const [bestTimeSlots, setBestTimeSlots] = useState<BestTimeSlot[]>([]);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    void loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const meData = await getMe();
      setData(meData);

      const activeWorkspace = pickActiveWorkspace(meData.workspaces);
      if (activeWorkspace) {
        const [schedRes, contentRes, evergreenRes, accountsRes, queueSlotsRes] = await Promise.all([
          getScheduledPosts(activeWorkspace.id),
          getContentItems(activeWorkspace.id),
          getEvergreenRules(activeWorkspace.id),
          getSocialAccounts(activeWorkspace.id),
          getQueueSlots(activeWorkspace.id),
        ]);

        setScheduledList(schedRes.posts);
        setEvergreenRules(evergreenRes.rules);
        // Only allow scheduling content items that have variants and aren't archived
        setDraftsList(contentRes.content.filter((c) => c.variants.length > 0));
        setSocialAccounts(accountsRes.accounts.filter((a) => a.status === 'connected'));
        setQueueSlots(queueSlotsRes.slots);
      }
    } catch (err) {
      // Redirect to login only on a genuine 401; a transient error on a secondary
      // endpoint must not bounce an authenticated user out of the app.
      if (isAuthError(err)) {
        router.push('/login');
      } else {
        setGlobalError(t('errors.loadData'));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    const variant = availableVariants.find((v) => v.id === selectedVariantId);
    if (!activeWorkspace || !variant) {
      setBestTimeSlots([]);
      return;
    }
    getBestTimeToPost(activeWorkspace.id, variant.platform)
      .then((res) => setBestTimeSlots(res.recommended ?? []))
      .catch(() => setBestTimeSlots([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariantId]);

  function applyBestTimeSlot(slot: BestTimeSlot) {
    const now = new Date();
    const target = new Date(now);
    const dayDiff = (slot.weekday - now.getDay() + 7) % 7;
    target.setDate(now.getDate() + dayDiff);
    target.setHours(slot.hour, 0, 0, 0);
    if (target <= now) {
      target.setDate(target.getDate() + 7);
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    const localValue = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
    setScheduledAtInput(localValue);
  }

  function findScheduleConflict(socialAccountId: string, scheduledAtIso: string): ScheduledPost | null {
    const targetTime = new Date(scheduledAtIso).getTime();
    const CONFLICT_WINDOW_MS = 15 * 60 * 1000;
    return (
      scheduledList.find((post) => {
        if (post.socialAccountId !== socialAccountId) return false;
        if (post.status === 'cancelled' || post.status === 'published') return false;
        return Math.abs(new Date(post.scheduledAt).getTime() - targetTime) < CONFLICT_WINDOW_MS;
      }) || null
    );
  }

  async function refreshList() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    try {
      const schedRes = await getScheduledPosts(activeWorkspace.id);
      setScheduledList(schedRes.posts);
    } catch (err) {
      setGlobalError(t('errors.refreshQueue'));
    }
  }

  async function refreshEvergreenRules() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    try {
      const res = await getEvergreenRules(activeWorkspace.id);
      setEvergreenRules(res.rules);
    } catch (err) {
      setGlobalError(t('errors.refreshEvergreen'));
    }
  }

  async function handleSchedulePostSubmit(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContentId || !selectedVariantId || !scheduledAtInput) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      // Date conversion to ISO
      const isoDate = new Date(scheduledAtInput).toISOString();

      await schedulePost(activeWorkspace.id, {
        contentItemId: selectedContentId,
        platformVariantId: selectedVariantId,
        scheduledAt: isoDate,
        timezone,
      });

      setSuccessMessage(t('success.scheduled'));
      setShowModal(false);
      
      // Reset form
      setSelectedContentId('');
      setSelectedVariantId('');
      setScheduledAtInput('');

      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.schedule'));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateEvergreenRule(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !evergreenContentId || !evergreenVariantId || !evergreenNextRunAt) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      await createEvergreenRule(activeWorkspace.id, {
        contentItemId: evergreenContentId,
        platformVariantId: evergreenVariantId,
        intervalDays: Number(evergreenIntervalDays),
        nextRunAt: new Date(evergreenNextRunAt).toISOString(),
        timezone,
        maxRuns: evergreenMaxRuns ? Number(evergreenMaxRuns) : null,
      });

      setSuccessMessage(t('success.evergreenCreated'));
      setEvergreenContentId('');
      setEvergreenVariantId('');
      setEvergreenNextRunAt('');
      setEvergreenMaxRuns('');
      await refreshEvergreenRules();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.evergreenCreate'));
    } finally {
      setSaving(false);
    }
  }

  async function handlePauseEvergreenRule(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    try {
      await pauseEvergreenRule(activeWorkspace.id, id);
      setSuccessMessage(t('success.evergreenPaused'));
      await refreshEvergreenRules();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.evergreenPause'));
    }
  }

  async function handleResumeEvergreenRule(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    try {
      await resumeEvergreenRule(activeWorkspace.id, id);
      setSuccessMessage(t('success.evergreenResumed'));
      await refreshEvergreenRules();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.evergreenResume'));
    }
  }

  async function handleArchiveEvergreenRule(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    if (!(await confirm(t('confirm.archiveRule'), { confirmText: t('actions.archive') }))) return;

    setGlobalError(null);
    try {
      await archiveEvergreenRule(activeWorkspace.id, id);
      setSuccessMessage(t('success.evergreenArchived'));
      await refreshEvergreenRules();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.evergreenArchive'));
    }
  }

  async function handleToggleRuleHistory(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    if (expandedRuleId === id) {
      setExpandedRuleId(null);
      return;
    }

    setExpandedRuleId(id);

    if (historyByRule[id]) {
      return;
    }

    setLoadingHistoryId(id);
    try {
      const res = await getEvergreenRuleHistory(activeWorkspace.id, id);
      setHistoryByRule((prev) => ({ ...prev, [id]: res.history }));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.evergreenHistory'));
    } finally {
      setLoadingHistoryId(null);
    }
  }

  async function handleAddQueueSlot(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !slotAccountId) return;

    setGlobalError(null);
    setSavingSlot(true);

    try {
      await addQueueSlot(activeWorkspace.id, {
        socialAccountId: slotAccountId,
        dayOfWeek: Number(slotDay),
        time: slotTime,
      });
      const res = await getQueueSlots(activeWorkspace.id);
      setQueueSlots(res.slots);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.addSlot'));
    } finally {
      setSavingSlot(false);
    }
  }

  async function handleRemoveQueueSlot(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);

    try {
      await removeQueueSlot(activeWorkspace.id, id);
      setQueueSlots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.removeSlot'));
    }
  }

  async function handleCancel(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || busyPostId) return;

    if (!(await confirm(t('confirm.cancelPost'), { danger: true, confirmText: t('confirm.cancelPostConfirm'), cancelText: t('confirm.keep') }))) return;

    setBusyPostId(id);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await cancelScheduledPost(activeWorkspace.id, id);
      setSuccessMessage(t('success.cancelled'));
      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.cancel'));
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleRetry(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || busyPostId) return;

    setBusyPostId(id);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await retryScheduledPost(activeWorkspace.id, id);
      setSuccessMessage(t('success.retryQueued'));
      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.retry'));
    } finally {
      setBusyPostId(null);
    }
  }

  async function handlePublishNow(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || busyPostId) return;

    if (!(await confirm(t('confirm.publishNow')))) return;

    setBusyPostId(id);
    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await publishScheduledPostNow(activeWorkspace.id, id);
      setSuccessMessage(t('success.publishTriggered'));
      setTimeout(() => {
        void refreshList();
      }, 1000);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('errors.publish'));
    } finally {
      setBusyPostId(null);
    }
  }

  function toggleBulkSelect(id: string) {
    setBulkSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const bulkEligible = scheduledList.filter(
    (p) => p.status === 'scheduled' || p.status === 'retry_pending' || p.status === 'failed',
  );

  function toggleBulkSelectAll() {
    if (bulkSelectedIds.length === bulkEligible.length) {
      setBulkSelectedIds([]);
    } else {
      setBulkSelectedIds(bulkEligible.map((p) => p.id));
    }
  }

  async function handleBulkCancel() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || bulkSelectedIds.length === 0) return;
    if (!(await confirm(t('confirm.bulkCancel', { count: bulkSelectedIds.length }), { danger: true, confirmText: t('confirm.cancelPosts'), cancelText: t('confirm.keep') }))) return;

    setBulkBusy(true);
    setGlobalError(null);
    const failures: string[] = [];
    for (const id of bulkSelectedIds) {
      try {
        await cancelScheduledPost(activeWorkspace.id, id);
      } catch {
        failures.push(id);
      }
    }
    setBulkSelectedIds([]);
    setBulkBusy(false);
    await refreshList();
    setSuccessMessage(
      failures.length === 0
        ? t('success.bulkCancelled')
        : t('success.bulkCancelledWithFailures', { count: failures.length }),
    );
  }

  async function handleBulkRetry() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || bulkSelectedIds.length === 0) return;

    setBulkBusy(true);
    setGlobalError(null);
    const failures: string[] = [];
    for (const id of bulkSelectedIds) {
      const post = scheduledList.find((p) => p.id === id);
      if (post?.status !== 'failed' && post?.status !== 'retry_pending') continue;
      try {
        await retryScheduledPost(activeWorkspace.id, id);
      } catch {
        failures.push(id);
      }
    }
    setBulkSelectedIds([]);
    setBulkBusy(false);
    await refreshList();
    setSuccessMessage(
      failures.length === 0 ? t('success.bulkRetryQueued') : t('success.bulkRetryWithFailures', { count: failures.length }),
    );
  }

  function getStatusStyles(status: string) {
    switch (status) {
      case 'published':
        return 'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-900/40 dark:text-violet-300 dark:border-violet-800';
      case 'publishing':
        return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800 animate-pulse';
      case 'failed':
        return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800';
      case 'cancelled':
        return 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-[#1C2340] dark:text-[#A6ADCC] dark:border-[#2A3050]';
      case 'retry_pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800';
      default:
        return 'bg-yellow-50 text-yellow-700 border-yellow-100 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800';
    }
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);
  const selectedDraft = draftsList.find((c) => c.id === selectedContentId);
  const selectedEvergreenDraft = draftsList.find((c) => c.id === evergreenContentId);
  // Show only validated variants
  const availableVariants = selectedDraft?.variants.filter((v) => v.validationStatus === 'valid') || [];
  const availableEvergreenVariants = selectedEvergreenDraft?.variants.filter((v) => v.validationStatus === 'valid') || [];
  const selectedVariant = availableVariants.find((v) => v.id === selectedVariantId);
  const scheduleConflict =
    selectedVariant?.socialAccount?.id && scheduledAtInput
      ? findScheduleConflict(selectedVariant.socialAccount.id, new Date(scheduledAtInput).toISOString())
      : null;

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600 dark:text-[#A6ADCC]">{t('loading')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
      <div className="mx-auto grid max-w-5xl gap-6">
        
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#232A45] pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">
              {t('subtitle')}
            </p>
          </div>

          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105 text-center"
          >
            {t('schedulePost')}
          </button>
        </header>

        {/* Global Messages */}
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

        {/* Scheduler List Table */}
        <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('queueHeading')}</h2>
            <button
              onClick={refreshList}
              className="text-xs font-semibold text-slate-600 dark:text-[#A6ADCC] hover:text-slate-900 dark:hover:text-[#F5F7FF] border border-slate-200 dark:border-[#232A45] rounded px-2.5 py-1"
            >
              {t('refreshStatus')}
            </button>
          </div>

          {bulkSelectedIds.length > 0 && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/30 px-4 py-2.5 text-sm">
              <span className="font-semibold text-violet-900 dark:text-violet-300">{t('selectedCount', { count: bulkSelectedIds.length })}</span>
              <div className="flex gap-2">
                <button
                  onClick={handleBulkRetry}
                  disabled={bulkBusy}
                  className="rounded border border-slate-300 dark:border-[#2A3050] bg-white dark:bg-[#1C2340] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#2A3050] disabled:opacity-50"
                >
                  {t('retryEligible')}
                </button>
                <button
                  onClick={handleBulkCancel}
                  disabled={bulkBusy}
                  className="rounded border border-red-200 dark:border-red-800 bg-white dark:bg-[#1C2340] px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-50"
                >
                  {bulkBusy ? t('working') : t('cancelSelected')}
                </button>
                <button
                  onClick={() => setBulkSelectedIds([])}
                  className="rounded px-2.5 py-1 text-xs font-semibold text-violet-800 dark:text-violet-300 hover:underline"
                >
                  {t('clear')}
                </button>
              </div>
            </div>
          )}

          {scheduledList.length === 0 ? (
            <div className="text-center p-8 border border-dashed border-slate-200 dark:border-[#232A45] rounded-lg">
              <p className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{t('emptyQueue')}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
                {t('emptyQueueHint', { action: t('schedulePost') })}
              </p>
            </div>
          ) : (
            <>
              {/* Bulk action bar */}
              {selectedPostIds.size > 0 && (
                <div className="mb-3 flex items-center gap-3 rounded-lg bg-slate-900 px-4 py-2.5 text-white">
                  <span className="text-sm font-medium">{t('selectedCount', { count: selectedPostIds.size })}</span>
                  <button
                    onClick={handleBulkCancel}
                    disabled={bulkCancelling}
                    className="ml-auto rounded bg-red-600 hover:bg-red-500 disabled:opacity-50 px-3 py-1 text-xs font-semibold"
                  >
                    {bulkCancelling ? t('cancelling') : t('cancelSelected')}
                  </button>
                  <button
                    onClick={() => setSelectedPostIds(new Set())}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    {t('deselect')}
                  </button>
                </div>
              )}

              {/* Mobile cards */}
              <div className="sm:hidden grid gap-3">
                {scheduledList.map((post) => (
                  <div
                    key={post.id}
                    className={`rounded-lg border border-slate-200 p-3.5 ${bulkSelectedIds.includes(post.id) ? 'bg-blue-50/30' : 'bg-white'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        {(post.status === 'scheduled' || post.status === 'retry_pending' || post.status === 'failed') && (
                          <input
                            type="checkbox"
                            checked={bulkSelectedIds.includes(post.id)}
                            onChange={() => toggleBulkSelect(post.id)}
                            aria-label={t('aria.selectPost', { id: post.id })}
                            className="mt-1"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {post.contentItem?.title || t('unknownPost')}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {new Date(post.scheduledAt).toLocaleString(locale)} &middot; {post.timezone}
                          </p>
                        </div>
                      </div>
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold shrink-0 ${getStatusStyles(post.status)}`}>
                        {statusLabel(post.status)}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
                      <span className="capitalize font-mono">{post.platform}</span>
                      <span>{post.socialAccount?.name || t('unknownAccount')}</span>
                    </div>

                    {post.status === 'published' && post.externalUrl && (
                      <a
                        href={post.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 block text-xs text-violet-700 hover:underline break-all font-semibold"
                      >
                        {t('viewPost')}
                      </a>
                    )}
                    {post.status === 'failed' && (
                      <div className="mt-2 text-red-700 font-medium text-xs">
                        <p className="font-bold uppercase tracking-wider">{post.errorCode}</p>
                        <p className="mt-0.5">{post.errorMessage}</p>
                      </div>
                    )}
                    {post.status === 'retry_pending' && (
                      <div className="mt-2 text-yellow-700 text-xs">
                        <p className="font-bold uppercase tracking-wider">{t('attempt', { count: post.publishAttempts })}</p>
                        <p className="mt-0.5">
                          {t('nextRetry')}: {post.nextRetryAt ? new Date(post.nextRetryAt).toLocaleTimeString(locale) : t('soon')}
                        </p>
                      </div>
                    )}

                    {(post.status === 'scheduled' || post.status === 'retry_pending' || post.status === 'failed') && (
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => handlePublishNow(post.id)}
                          disabled={busyPostId === post.id}
                          className="flex-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-2 py-1.5 text-xs font-semibold"
                        >
                          {busyPostId === post.id ? '...' : post.status === 'failed' ? t('forcePublish') : t('publishNow')}
                        </button>
                        {post.status === 'failed' ? (
                          <button
                            onClick={() => handleRetry(post.id)}
                            disabled={busyPostId === post.id}
                            className="flex-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 px-2 py-1.5 text-xs font-semibold"
                          >
                            {tCommon('retry')}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleCancel(post.id)}
                            disabled={busyPostId === post.id}
                            className="flex-1 rounded border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50 px-2 py-1.5 text-xs font-semibold"
                          >
                            {tCommon('cancel')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-500">
                <thead className="bg-slate-50 text-xs uppercase text-slate-700 font-bold border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3 w-8">
                      <input
                        type="checkbox"
                        checked={bulkEligible.length > 0 && bulkSelectedIds.length === bulkEligible.length}
                        onChange={toggleBulkSelectAll}
                        aria-label={t('aria.selectAll')}
                      />
                    </th>
                    <th className="px-4 py-3">{t('th.scheduledFor')}</th>
                    <th className="px-4 py-3">{t('th.postTitle')}</th>
                    <th className="px-4 py-3">{t('th.platform')}</th>
                    <th className="px-4 py-3">{t('th.targetProfile')}</th>
                    <th className="px-4 py-3">{t('th.status')}</th>
                    <th className="px-4 py-3">{t('th.diagnostics')}</th>
                    <th className="px-4 py-3 text-right">{t('th.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scheduledList.map((post) => (
                    <tr key={post.id} className={`hover:bg-slate-50/50 ${bulkSelectedIds.includes(post.id) ? 'bg-blue-50/30' : ''}`}>
                      <td className="px-4 py-4">
                        {(post.status === 'scheduled' || post.status === 'retry_pending' || post.status === 'failed') && (
                          <input
                            type="checkbox"
                            checked={bulkSelectedIds.includes(post.id)}
                            onChange={() => toggleBulkSelect(post.id)}
                            aria-label={t('aria.selectPost', { id: post.id })}
                          />
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs font-semibold text-slate-900">
                        {new Date(post.scheduledAt).toLocaleString(locale)}
                        <span className="block text-[10px] text-slate-400 font-normal">{post.timezone}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-semibold text-slate-900">
                          {post.contentItem?.title || t('unknownPost')}
                        </span>
                      </td>
                      <td className="px-4 py-4 capitalize text-xs font-mono">
                        {post.platform}
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-slate-600">
                        {post.socialAccount?.name || t('unknownAccount')}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${
                          getStatusStyles(post.status)
                        }`}>
                          {statusLabel(post.status)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        {post.status === 'published' && post.externalUrl && (
                          <a
                            href={post.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-violet-700 hover:underline break-all font-semibold"
                          >
                            {t('viewPost')}
                          </a>
                        )}
                        {post.status === 'failed' && (
                          <div className="text-red-700 font-medium">
                            <p className="font-bold text-[9px] uppercase tracking-wider">{post.errorCode}</p>
                            <p className="mt-0.5 text-[11px] max-w-xs truncate" title={post.errorMessage || ''}>
                              {post.errorMessage}
                            </p>
                          </div>
                        )}
                        {post.status === 'retry_pending' && (
                          <div className="text-yellow-700">
                            <p className="font-bold text-[9px] uppercase tracking-wider">{t('attempt', { count: post.publishAttempts })}</p>
                            <p className="mt-0.5 text-[10px]">
                              {t('nextRetry')}: {post.nextRetryAt ? new Date(post.nextRetryAt).toLocaleTimeString(locale) : t('soon')}
                            </p>
                          </div>
                        )}
                        {post.status === 'scheduled' && <span className="text-slate-400 italic">{t('queueing')}</span>}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex justify-end gap-1">
                          {(post.status === 'scheduled' || post.status === 'retry_pending') && (
                            <>
                              <button
                                onClick={() => handlePublishNow(post.id)}
                                disabled={busyPostId === post.id}
                                className="rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-2 py-1 text-[10px] font-semibold"
                              >
                                {busyPostId === post.id ? '...' : t('publishNow')}
                              </button>
                              <button
                                onClick={() => handleCancel(post.id)}
                                disabled={busyPostId === post.id}
                                className="rounded border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50 px-2 py-1 text-[10px] font-semibold"
                              >
                                {tCommon('cancel')}
                              </button>
                            </>
                          )}
                          {post.status === 'failed' && (
                            <>
                              <button
                                onClick={() => handlePublishNow(post.id)}
                                disabled={busyPostId === post.id}
                                className="rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-2 py-1 text-[10px] font-semibold"
                              >
                                {busyPostId === post.id ? '...' : t('forcePublish')}
                              </button>
                              <button
                                onClick={() => handleRetry(post.id)}
                                disabled={busyPostId === post.id}
                                className="rounded border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 px-2 py-1 text-[10px] font-semibold"
                              >
                                {tCommon('retry')}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </section>

        {/* Evergreen Rules */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm grid gap-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">{t('evergreenHeading')}</h2>
              <p className="text-sm text-slate-500">
                {t('evergreenSubtitle')}
              </p>
            </div>
            <button
              onClick={refreshEvergreenRules}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded px-2.5 py-1"
            >
              {t('refreshRules')}
            </button>
          </div>

          <form onSubmit={handleCreateEvergreenRule} className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4 md:grid-cols-5">
            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC] md:col-span-2">
              {t('contentDraft')}
              <select
                className="rounded-lg border border-slate-300 dark:border-[#2A3050] bg-white dark:bg-[#1C2340] px-3 py-2 text-sm dark:text-[#F5F7FF]"
                value={evergreenContentId}
                onChange={(e) => {
                  setEvergreenContentId(e.target.value);
                  setEvergreenVariantId('');
                }}
                required
              >
                <option value="">{t('chooseDraft')}</option>
                {draftsList.map((draft) => (
                  <option key={draft.id} value={draft.id}>
                    {draft.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC] md:col-span-2">
              {t('validVariant')}
              <select
                className="rounded-lg border border-slate-300 dark:border-[#2A3050] bg-white dark:bg-[#1C2340] px-3 py-2 text-sm dark:text-[#F5F7FF]"
                value={evergreenVariantId}
                onChange={(e) => setEvergreenVariantId(e.target.value)}
                required
                disabled={!evergreenContentId}
              >
                <option value="">{t('chooseVariant')}</option>
                {availableEvergreenVariants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.socialAccount?.name} ({variant.platform})
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC]">
              {t('everyNDays')}
              <input
                type="number"
                min={1}
                max={365}
                className="rounded-lg border border-slate-300 dark:border-[#2A3050] bg-white dark:bg-[#1C2340] px-3 py-2 text-sm dark:text-[#F5F7FF]"
                value={evergreenIntervalDays}
                onChange={(e) => setEvergreenIntervalDays(e.target.value)}
                required
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC] md:col-span-2">
              {t('firstRepostTime')}
              <input
                type="datetime-local"
                className="rounded-lg border border-slate-300 dark:border-[#2A3050] bg-white dark:bg-[#1C2340] px-3 py-2 text-sm dark:text-[#F5F7FF]"
                value={evergreenNextRunAt}
                onChange={(e) => setEvergreenNextRunAt(e.target.value)}
                required
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC]">
              {t('maxRuns')}
              <input
                type="number"
                min={1}
                className="rounded-lg border border-slate-300 dark:border-[#2A3050] bg-white dark:bg-[#1C2340] px-3 py-2 text-sm dark:text-[#F5F7FF]"
                value={evergreenMaxRuns}
                onChange={(e) => setEvergreenMaxRuns(e.target.value)}
                placeholder={t('noLimit')}
              />
            </label>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={saving || !evergreenContentId || !evergreenVariantId}
                className="w-full rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
              >
                {saving ? t('saving') : t('createEvergreenRule')}
              </button>
            </div>
          </form>

          {evergreenRules.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center">
              <p className="text-sm font-medium text-slate-900">{t('emptyEvergreen')}</p>
              <p className="mt-1 text-sm text-slate-500">{t('emptyEvergreenHint')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-500">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase text-slate-700">
                  <tr>
                    <th className="px-4 py-3">{t('th.draft')}</th>
                    <th className="px-4 py-3">{t('th.platform')}</th>
                    <th className="px-4 py-3">{t('th.cadence')}</th>
                    <th className="px-4 py-3">{t('th.nextRun')}</th>
                    <th className="px-4 py-3">{t('th.status')}</th>
                    <th className="px-4 py-3 text-right">{t('th.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evergreenRules.map((rule) => {
                    const history = historyByRule[rule.id];
                    const isExpanded = expandedRuleId === rule.id;

                    return (
                      <Fragment key={rule.id}>
                        <tr className="hover:bg-slate-50/50">
                          <td className="px-4 py-4 font-semibold text-slate-900">
                            {rule.contentItem?.title || t('unknownDraft')}
                            <span className="block text-[10px] font-normal text-slate-400">
                              {t('runsCreated')}: {rule.runsCreated}{rule.maxRuns ? ` / ${rule.maxRuns}` : ''}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-xs font-mono capitalize">
                            {rule.platform}
                            <span className="block font-sans text-[10px] text-slate-400">
                              {rule.socialAccount?.name || t('unknownAccount')}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-xs">
                            {t('everyDays', { count: rule.intervalDays })}
                          </td>
                          <td className="px-4 py-4 text-xs">
                            {new Date(rule.nextRunAt).toLocaleString(locale)}
                            <span className="block text-[10px] text-slate-400">{rule.timezone}</span>
                          </td>
                          <td className="px-4 py-4">
                            <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                              rule.status === 'active'
                                ? 'border-violet-200 bg-violet-50 text-violet-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}>
                              {ruleStatusLabel(rule.status)}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <div className="flex justify-end gap-1">
                              {rule.status === 'active' ? (
                                <button
                                  onClick={() => handlePauseEvergreenRule(rule.id)}
                                  className="rounded border border-slate-300 dark:border-[#2A3050] px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45]"
                                >
                                  {t('pause')}
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleResumeEvergreenRule(rule.id)}
                                  className="rounded border border-violet-200 px-2 py-1 text-[10px] font-semibold text-violet-700 hover:bg-violet-50"
                                >
                                  {t('resume')}
                                </button>
                              )}
                              <button
                                onClick={() => handleToggleRuleHistory(rule.id)}
                                className="rounded border border-slate-300 dark:border-[#2A3050] px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45]"
                              >
                                {t('history')}
                              </button>
                              <button
                                onClick={() => handleArchiveEvergreenRule(rule.id)}
                                className="rounded border border-red-200 px-2 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                {t('actions.archive')}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={6} className="bg-slate-50/60 px-4 py-3">
                              {loadingHistoryId === rule.id ? (
                                <p className="text-xs text-slate-500 animate-pulse">{t('loadingHistory')}</p>
                              ) : history && history.length > 0 ? (
                                <ul className="grid gap-1.5">
                                  {history.map((entry) => (
                                    <li key={entry.id} className="flex items-baseline gap-3 text-xs">
                                      <span className="text-slate-400 font-mono">
                                        {new Date(entry.createdAt).toLocaleString(locale)}
                                      </span>
                                      <span className="font-semibold text-slate-700">
                                        {entry.action.replace(/_/g, ' ')}
                                      </span>
                                      {entry.after !== null && entry.after !== undefined && (
                                        <span className="truncate text-slate-400">
                                          {JSON.stringify(entry.after)}
                                        </span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-xs text-slate-500">{t('noRunHistory')}</p>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Queue Slots */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950 mb-1">{t('queueSlotsHeading')}</h2>
          <p className="text-sm text-slate-500 mb-4">
            {t('queueSlotsSubtitle')}
          </p>

          <form onSubmit={handleAddQueueSlot} className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4 md:grid-cols-4">
            <select
              value={slotAccountId}
              onChange={(e) => setSlotAccountId(e.target.value)}
              required
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-2 text-sm bg-white dark:bg-[#1C2340] dark:text-[#F5F7FF]"
            >
              <option value="">{t('chooseAccount')}</option>
              {socialAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} ({account.platform})
                </option>
              ))}
            </select>

            <select
              value={slotDay}
              onChange={(e) => setSlotDay(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-2 text-sm bg-white dark:bg-[#1C2340] dark:text-[#F5F7FF]"
            >
              {WEEKDAY_LABELS.map((label, index) => (
                <option key={label} value={index}>{label}</option>
              ))}
            </select>

            <input
              type="time"
              value={slotTime}
              onChange={(e) => setSlotTime(e.target.value)}
              required
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={savingSlot || !slotAccountId}
              className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2"
            >
              {savingSlot ? t('adding') : t('addSlot')}
            </button>
          </form>

          {queueSlots.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-6 text-center">
              <p className="text-sm text-slate-500">
                {t('emptyQueueSlots')}
              </p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-2">
              {queueSlots.map((slot) => (
                <li key={slot.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                  <div className="text-sm">
                    <span className="font-semibold text-slate-900">{slot.socialAccount?.name || t('unknownAccount')}</span>
                    <span className="ml-2 text-xs font-mono uppercase text-slate-400">{slot.socialAccount?.platform}</span>
                    <span className="ml-3 text-slate-600">{WEEKDAY_LABELS[slot.dayOfWeek]} {t('at')} {slot.time}</span>
                  </div>
                  <button
                    onClick={() => handleRemoveQueueSlot(slot.id)}
                    className="rounded border border-red-200 px-2 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-50"
                  >
                    {t('remove')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* MODAL: SCHEDULE NEW POST */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-gradient-to-r from-[#A855F7] to-[#EC4899]/40 backdrop-blur-sm animate-fadeIn">
            <div className="relative w-full h-screen sm:h-auto max-w-full sm:max-w-md rounded-none sm:rounded-xl border-0 sm:border border-slate-200 bg-white p-6 shadow-lg overflow-y-auto overflow-x-hidden">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-lg font-semibold text-slate-950">{t('modalTitle')}</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSchedulePostSubmit} className="mt-4 grid gap-4">
                
                <label className="grid gap-1.5 text-sm font-medium text-slate-700 min-w-0">
                  {t('selectBaseDraft')}
                  <select
                    className="w-full min-w-0 rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-2 text-sm bg-white dark:bg-[#1C2340] dark:text-[#F5F7FF] truncate"
                    onChange={(e) => {
                      setSelectedContentId(e.target.value);
                      setSelectedVariantId(''); // reset variant
                    }}
                    required
                    value={selectedContentId}
                  >
                    <option value="">{t('chooseContentDraft')}</option>
                    {draftsList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.contentType.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                </label>

                {selectedContentId && (
                  <label className="grid gap-1.5 text-sm font-medium text-slate-700 animate-slideDown min-w-0">
                    {t('selectVariant')}
                    <select
                      className="w-full min-w-0 rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-2 text-sm bg-white dark:bg-[#1C2340] dark:text-[#F5F7FF] truncate"
                      onChange={(e) => setSelectedVariantId(e.target.value)}
                      required
                      value={selectedVariantId}
                    >
                      <option value="">{t('chooseVariant')}</option>
                      {availableVariants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.socialAccount?.name} ({v.platform.toUpperCase()} {t('shortsPost')})
                        </option>
                      ))}
                    </select>
                    {availableVariants.length === 0 && (
                      <span className="text-xs text-red-600 font-medium mt-1">
                        {t('noValidatedVariants')}
                      </span>
                    )}
                  </label>
                )}

                {bestTimeSlots.length > 0 && (
                  <div className="grid gap-1.5">
                    <span className="text-sm font-medium text-slate-700">{t('suggestedBestTimes')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {bestTimeSlots.map((slot, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyBestTimeSlot(slot)}
                          className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700 hover:bg-violet-100"
                        >
                          {WEEKDAY_NAMES[slot.weekday]} {String(slot.hour).padStart(2, '0')}:00
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="grid gap-1.5 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                  {t('scheduledTimeLabel')}
                  <input
                    type="datetime-local"
                    className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                    onChange={(e) => setScheduledAtInput(e.target.value)}
                    required
                    value={scheduledAtInput}
                  />
                </label>

                {scheduleConflict && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {t('conflictWarning', { time: new Date(scheduleConflict.scheduledAt).toLocaleString(locale) })}
                  </div>
                )}

                <label className="grid gap-1.5 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                  {t('timezone')}
                  <input
                    type="text"
                    className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                    onChange={(e) => setTimezone(e.target.value)}
                    required
                    value={timezone}
                  />
                </label>

                <div className="flex gap-2 justify-end border-t border-slate-100 pt-4 mt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    {tCommon('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !selectedVariantId}
                    className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2"
                  >
                    {saving ? t('scheduling') : t('confirmSchedule')}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
