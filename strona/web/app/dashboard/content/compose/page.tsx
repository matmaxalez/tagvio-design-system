'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import PostPreview from '../../../../components/PostPreview';

import {
  getMe,
  getSocialAccounts,
  composeContent,
  getTemplates,
  createTemplate,
  deleteTemplate,
  MeResponse,
  SocialAccount,
  MediaAsset,
  ComposeVariantInput,
  ComposeDispatchResult,
  PostTemplate,
  getPinterestBoards,
  PinterestBoard,
} from '../../../../lib/api';
import { uploadFileChunked } from '../../../../lib/upload';
import { pickActiveWorkspace } from '../../../../lib/workspace';
import { useDialog } from '../../../../components/DialogProvider';
import { SUPPORTED_MEDIA_ACCEPT } from '../../../../lib/media';

type VariantOverride = {
  title?: string;
  caption?: string;
  visibility?: 'private' | 'public' | 'unlisted';
  madeForKids?: boolean;
  boardId?: string; // Pinterest: required target board
};

type RepostUnit = 'days' | 'weeks' | 'months' | 'years';
const UNIT_TO_DAYS: Record<RepostUnit, number> = { days: 1, weeks: 7, months: 30, years: 365 };

export default function ComposePostPage() {
  const router = useRouter();
  const t = useTranslations('Compose');
  const tCommon = useTranslations('Common');
  const { confirm, prompt } = useDialog();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [data, setData] = useState<MeResponse | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  // Pinterest boards per account id, fetched on demand for the board picker.
  const [pinterestBoards, setPinterestBoards] = useState<Record<string, PinterestBoard[]>>({});
  const [overrides, setOverrides] = useState<Record<string, VariantOverride>>({});

  const [media, setMedia] = useState<MediaAsset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  const [sharedTitle, setSharedTitle] = useState('');
  const [sharedCaption, setSharedCaption] = useState('');
  const [sharedTags, setSharedTags] = useState('');

  const [templates, setTemplates] = useState<PostTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  const [repostMode, setRepostMode] = useState<'none' | 'interval'>('none');
  const [repostAmount, setRepostAmount] = useState('1');
  const [repostUnit, setRepostUnit] = useState<RepostUnit>('weeks');
  const [repostMaxRuns, setRepostMaxRuns] = useState('');

  const [showScheduleInput, setShowScheduleInput] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [rightPanelTab, setRightPanelTab] = useState<'settings' | 'preview'>('settings');

  useEffect(() => {
    void loadInitialData();
  }, []);

  // Fetch Pinterest boards for any selected Pinterest account we haven't loaded yet, so
  // the settings panel can show a board picker. A pin can't publish without a board_id.
  useEffect(() => {
    const workspace = pickActiveWorkspace(data?.workspaces);
    if (!workspace) return;
    for (const accountId of selectedAccountIds) {
      const account = accounts.find((a) => a.id === accountId);
      if (account?.platform !== 'pinterest' || pinterestBoards[accountId]) continue;
      getPinterestBoards(workspace.id, accountId)
        .then((res) => setPinterestBoards((prev) => ({ ...prev, [accountId]: res.boards })))
        .catch(() => setPinterestBoards((prev) => ({ ...prev, [accountId]: [] })));
    }
  }, [selectedAccountIds, accounts, data, pinterestBoards]);

  async function loadInitialData() {
    try {
      setLoading(true);
      const meData = await getMe();
      setData(meData);

      const activeWorkspace = pickActiveWorkspace(meData.workspaces);
      if (activeWorkspace) {
        const [res, templatesRes] = await Promise.all([
          getSocialAccounts(activeWorkspace.id),
          getTemplates(activeWorkspace.id).catch(() => ({ templates: [] })),
        ]);
        setAccounts(res.accounts.filter((a) => a.status === 'connected'));
        setTemplates(templatesRes.templates);
      }
    } catch {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }

  function toggleAccount(id: string) {
    setSelectedAccountIds((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  }

  function applyTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    const template = templates.find((t) => t.id === templateId);
    if (!template) return;
    setSharedTitle(template.title || '');
    setSharedCaption(template.caption || '');
    setSharedTags(template.hashtags.join(', '));
  }

  async function handleSaveTemplate() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    const name = await prompt(t('templateNamePrompt'), { title: t('templateNameTitle'), placeholder: t('templateNamePlaceholder') });
    if (!name?.trim()) return;

    setSavingTemplate(true);
    setGlobalError(null);
    try {
      const tags = sharedTags.split(',').map((t) => t.trim()).filter(Boolean);
      const { template } = await createTemplate(activeWorkspace.id, {
        name: name.trim(),
        contentType: media?.type === 'image' ? 'image_post' : 'short_video',
        title: sharedTitle || undefined,
        caption: sharedCaption || undefined,
        hashtags: tags,
      });
      setTemplates((prev) => [template, ...prev]);
      setSuccessMessage(t('templateSaved'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('saveTemplateError'));
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    if (!(await confirm(t('deleteTemplateConfirm'), { danger: true, confirmText: tCommon('delete') }))) return;

    try {
      await deleteTemplate(activeWorkspace.id, id);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      if (selectedTemplateId === id) setSelectedTemplateId('');
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('deleteTemplateError'));
    }
  }

  function updateOverride(accountId: string, patch: Partial<VariantOverride>) {
    setOverrides((prev) => ({ ...prev, [accountId]: { ...prev[accountId], ...patch } }));
  }

  async function handleFileSelected(file: File) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setUploading(true);
    setUploadPct(0);

    try {
      const asset = await uploadFileChunked(activeWorkspace.id, file, { onProgress: setUploadPct });
      setMedia(asset);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('uploadError'));
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  }

  function buildVariants(): ComposeVariantInput[] {
    const tags = sharedTags.split(',').map((t) => t.trim()).filter(Boolean);

    return selectedAccountIds.map((accountId) => {
      const account = accounts.find((a) => a.id === accountId)!;
      const override = overrides[accountId] || {};

      if (account.platform === 'youtube') {
        return {
          socialAccountId: accountId,
          platform: 'youtube',
          postType: 'short',
          title: override.title || sharedTitle,
          description: sharedCaption,
          hashtags: tags,
          platformSettings: {
            privacyStatus: override.visibility || 'private',
            madeForKids: override.madeForKids ?? false,
          },
        };
      }

      if (account.platform === 'pinterest') {
        return {
          socialAccountId: accountId,
          platform: 'pinterest',
          postType: 'post',
          caption: override.caption || sharedCaption,
          hashtags: tags,
          platformSettings: override.boardId ? { boardId: override.boardId } : {},
        };
      }

      return {
        socialAccountId: accountId,
        platform: account.platform,
        postType: 'post',
        caption: override.caption || sharedCaption,
        hashtags: tags,
      };
    });
  }

  function buildRepost() {
    if (repostMode !== 'interval') return null;
    const amount = Number(repostAmount);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    return {
      intervalDays: Math.round(amount * UNIT_TO_DAYS[repostUnit]),
      maxRuns: repostMaxRuns ? Number(repostMaxRuns) : null,
    };
  }

  async function handleDispatch(action: 'draft' | 'now' | 'schedule' | 'queue') {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    if (selectedAccountIds.length === 0) {
      setGlobalError(t('selectAccountError'));
      return;
    }

    if (action === 'schedule' && !scheduledAt) {
      setShowScheduleInput(true);
      return;
    }

    // Pinterest pins must target a board; catch it here with a clear message instead of
    // letting the publish fail later in the worker.
    const pinterestMissingBoard = selectedAccountIds.find((id) => {
      const account = accounts.find((a) => a.id === id);
      return account?.platform === 'pinterest' && !(overrides[id]?.boardId);
    });
    if (pinterestMissingBoard) {
      const acc = accounts.find((a) => a.id === pinterestMissingBoard);
      setGlobalError(t('pinterestBoardRequired', { name: acc?.name ?? '' }));
      setRightPanelTab('settings');
      return;
    }

    setGlobalError(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      const inferredContentType = media?.type === 'image' ? 'image_post' : 'short_video';

      const res = await composeContent(activeWorkspace.id, {
        title: sharedTitle || 'Untitled post',
        description: sharedCaption,
        contentType: inferredContentType,
        primaryMediaAssetId: media?.id,
        tags: sharedTags.split(',').map((t) => t.trim()).filter(Boolean),
        variants: buildVariants(),
        action,
        scheduledAt: action === 'schedule' ? new Date(scheduledAt).toISOString() : undefined,
        repost: buildRepost(),
      });

      setSuccessMessage(summarizeDispatch(action, res.dispatched));
      router.push('/dashboard/content');
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('createPostError'));
    } finally {
      setSubmitting(false);
    }
  }

  function summarizeDispatch(action: string, dispatched: ComposeDispatchResult[]): string {
    if (action === 'draft') return t('draftSaved');

    const scheduled = dispatched.filter((d) => d.status === 'scheduled').length;
    const skipped = dispatched.filter((d) => d.status === 'skipped');

    let message = t('platformsScheduled', { count: scheduled });
    if (skipped.length > 0) {
      message += ` ${t('skippedSuffix', { count: skipped.length, reasons: skipped.map((s) => s.reason).join('; ') })}`;
    }
    return message;
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600 dark:text-[#A6ADCC]">{tCommon('loading')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
      <div className="mx-auto grid max-w-6xl gap-6">
        <header className="border-b border-slate-200 dark:border-[#232A45] pb-6">
          <Link href="/dashboard/content" className="text-sm font-medium text-violet-700 dark:text-violet-400 hover:underline">
            &larr; {t('backToStudio')}
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
        </header>

        {successMessage && (
          <div className="rounded-lg bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800 p-4 text-sm text-violet-800 dark:text-violet-300">{successMessage}</div>
        )}
        {globalError && (
          <div className="rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-4 text-sm text-red-800 dark:text-red-300 flex justify-between">
            <span>{globalError}</span>
            <button onClick={() => setGlobalError(null)} className="font-semibold hover:text-red-950 dark:hover:text-red-100">✕</button>
          </div>
        )}

        {/* Account selector */}
        <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-[#F5F7FF] mb-3">{t('chooseAccounts')}</h2>
          {accounts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#A6ADCC]">{t('noConnectedAccounts')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {accounts.map((account) => {
                const isSelected = selectedAccountIds.includes(account.id);
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => toggleAccount(account.id)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm max-w-full min-w-0 ${
                      isSelected ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300' : 'border-slate-300 dark:border-[#2A3050] text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45]'
                    }`}
                  >
                    {account.avatarUrl ? (
                      <img src={account.avatarUrl} alt={account.name} className="h-5 w-5 shrink-0 rounded-full" />
                    ) : (
                      <span className="h-5 w-5 shrink-0 rounded-full bg-slate-200 dark:bg-[#2A3050] flex items-center justify-center text-[10px] font-bold">
                        {account.name[0]?.toUpperCase()}
                      </span>
                    )}
                    <span className="truncate">{account.name}</span>
                    <span className="text-[10px] shrink-0 uppercase text-slate-400">{account.platform}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Shared content */}
          <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm grid gap-4">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('mediaAndMessage')}</h2>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) void handleFileSelected(file);
              }}
              onDragOver={(e) => e.preventDefault()}
              className="cursor-pointer rounded-lg border-2 border-dashed border-slate-300 dark:border-[#2A3050] p-8 text-center hover:border-violet-400"
            >
              {uploading ? (
                <div className="grid gap-2">
                  <p className="text-sm text-slate-500 dark:text-[#A6ADCC]">{t('uploading', { pct: Math.round(uploadPct * 100) })}</p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#2A3050]">
                    <div
                      className="h-full rounded-full bg-violet-600 transition-all"
                      style={{ width: `${Math.round(uploadPct * 100)}%` }}
                    />
                  </div>
                </div>
              ) : media ? (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-700 dark:text-[#A6ADCC]">{media.originalFilename}</span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setMedia(null); }}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline"
                  >
                    {t('remove')}
                  </button>
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-[#A6ADCC]">{t('dropzone')}</p>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={SUPPORTED_MEDIA_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file);
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedTemplateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="flex-1 min-w-0 truncate rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">{t('loadTemplate')}</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              {selectedTemplateId && (
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(selectedTemplateId)}
                  className="rounded-lg border border-red-200 px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  {tCommon('delete')}
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={savingTemplate || (!sharedTitle && !sharedCaption && !sharedTags)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {savingTemplate ? t('saving') : t('saveAsTemplate')}
              </button>
            </div>

            <input
              value={sharedTitle}
              onChange={(e) => setSharedTitle(e.target.value)}
              placeholder={t('titlePlaceholder')}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            />

            <textarea
              value={sharedCaption}
              onChange={(e) => setSharedCaption(e.target.value)}
              placeholder={t('captionPlaceholder')}
              rows={5}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            />

            <input
              value={sharedTags}
              onChange={(e) => setSharedTags(e.target.value)}
              placeholder={t('tagsPlaceholder')}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            />

            {/* Repost */}
            <div className="border-t border-slate-100 pt-4 grid gap-2">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('repostHeading')}</h3>
              <div className="flex items-center gap-2">
                <select
                  value={repostMode}
                  onChange={(e) => setRepostMode(e.target.value as 'none' | 'interval')}
                  className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                >
                  <option value="none">{t('repostNone')}</option>
                  <option value="interval">{t('repostInterval')}</option>
                </select>

                {repostMode === 'interval' && (
                  <>
                    <input
                      type="number"
                      min="1"
                      value={repostAmount}
                      onChange={(e) => setRepostAmount(e.target.value)}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                    />
                    <select
                      value={repostUnit}
                      onChange={(e) => setRepostUnit(e.target.value as RepostUnit)}
                      className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                    >
                      <option value="days">{t('unitDays')}</option>
                      <option value="weeks">{t('unitWeeks')}</option>
                      <option value="months">{t('unitMonths')}</option>
                      <option value="years">{t('unitYears')}</option>
                    </select>
                    <input
                      type="number"
                      min="1"
                      placeholder={t('maxRunsPlaceholder')}
                      value={repostMaxRuns}
                      onChange={(e) => setRepostMaxRuns(e.target.value)}
                      className="w-32 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Per-platform panels & Live Preview */}
          <div className="grid gap-4 h-fit">
            {selectedAccountIds.length > 0 && (
              <div className="flex border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setRightPanelTab('settings')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-[2px] transition-colors ${
                    rightPanelTab === 'settings' ? 'border-violet-600 text-violet-800' : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t('tabPlatformEdit')}
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanelTab('preview')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-[2px] transition-colors ${
                    rightPanelTab === 'preview' ? 'border-violet-600 text-violet-800' : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t('tabPreview', { count: selectedAccountIds.length })}
                </button>
              </div>
            )}

            {selectedAccountIds.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
                {t('selectAccountsHint')}
              </div>
            ) : rightPanelTab === 'settings' ? (
              selectedAccountIds.map((accountId) => {
                const account = accounts.find((a) => a.id === accountId)!;
                const override = overrides[accountId] || {};

                return (
                  <div key={accountId} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm grid gap-3">
                    <h3 className="text-sm font-semibold text-slate-950 capitalize break-words">{account.platform} — {account.name}</h3>

                    {account.platform === 'youtube' ? (
                      <>
                        <input
                          value={override.title ?? ''}
                          onChange={(e) => updateOverride(accountId, { title: e.target.value })}
                          placeholder={t('ytTitlePlaceholder', { title: sharedTitle })}
                          maxLength={100}
                          className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                        />
                        <div className="flex items-center gap-3">
                          <select
                            value={override.visibility || 'private'}
                            onChange={(e) => updateOverride(accountId, { visibility: e.target.value as VariantOverride['visibility'] })}
                            className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm bg-white"
                          >
                            <option value="private">{t('visibilityPrivate')}</option>
                            <option value="public">{t('visibilityPublic')}</option>
                            <option value="unlisted">{t('visibilityUnlisted')}</option>
                          </select>
                          <label className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={override.madeForKids ?? false}
                              onChange={(e) => updateOverride(accountId, { madeForKids: e.target.checked })}
                            />
                            {t('madeForKids')}
                          </label>
                        </div>
                      </>
                    ) : account.platform === 'pinterest' ? (
                      <>
                        <label className="text-xs font-medium text-slate-600">{t('boardLabel')}</label>
                        {pinterestBoards[accountId] === undefined ? (
                          <p className="text-sm text-slate-500">{t('loadingBoards')}</p>
                        ) : pinterestBoards[accountId].length === 0 ? (
                          <p className="text-sm text-amber-600">
                            {t('noBoards')}
                          </p>
                        ) : (
                          <select
                            value={override.boardId || ''}
                            onChange={(e) => updateOverride(accountId, { boardId: e.target.value })}
                            className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm bg-white"
                          >
                            <option value="">{t('selectBoard')}</option>
                            {pinterestBoards[accountId].map((b) => (
                              <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                          </select>
                        )}
                        <textarea
                          value={override.caption ?? ''}
                          onChange={(e) => updateOverride(accountId, { caption: e.target.value })}
                          placeholder={t('pinCaptionPlaceholder')}
                          rows={3}
                          maxLength={2200}
                          className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                        />
                      </>
                    ) : (
                      <textarea
                        value={override.caption ?? ''}
                        onChange={(e) => updateOverride(accountId, { caption: e.target.value })}
                        placeholder={t('captionOverridePlaceholder')}
                        rows={3}
                        maxLength={2200}
                        className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                      />
                    )}
                  </div>
                );
              })
            ) : (
              <div className="space-y-6">
                {selectedAccountIds.map((accountId) => {
                  const account = accounts.find((a) => a.id === accountId)!;
                  const override = overrides[accountId] || {};
                  const title = account.platform === 'youtube' ? (override.title || sharedTitle) : '';
                  const caption = account.platform === 'youtube' ? sharedCaption : (override.caption || sharedCaption);
                  const tags = sharedTags.split(',').map((t) => t.trim()).filter(Boolean);

                  return (
                    <div key={accountId} className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
                      <div className="text-xs text-slate-400 font-bold mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                        <span>{t('previewFor')}</span>
                        <span className="text-violet-400 font-extrabold">{account.platform} ({account.name})</span>
                      </div>
                      <PostPreview
                        platform={account.platform}
                        mediaUrl={media?.fileUrl || null}
                        mediaType={(media?.type as "video" | "image" | null) || null}
                        title={title}
                        caption={caption}
                        hashtags={tags}
                        accountName={account.name}
                        accountAvatar={account.avatarUrl || null}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          {showScheduleInput && (
            <div className="mb-4 flex items-center gap-3">
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={submitting || !scheduledAt}
                onClick={() => handleDispatch('schedule')}
                className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {t('confirmSchedule')}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDispatch('draft')}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-4 py-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45] disabled:opacity-60"
            >
              {t('saveAsDraft')}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDispatch('schedule')}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-4 py-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45] disabled:opacity-60"
            >
              {t('schedule')}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDispatch('queue')}
              className="rounded-lg border border-violet-300 px-4 py-2 text-sm font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-60"
            >
              {t('addToQueue')}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDispatch('now')}
              className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white hover:brightness-105 disabled:opacity-60"
            >
              {submitting ? t('publishing') : t('publishNow')}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
