'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  isAuthError,
  getMe,
  getMedia,
  getSocialAccounts,
  getContentItems,
  getContentItemDetails,
  updateContentItem,
  deleteContentItem,
  moveContentItem,
  createPlatformVariant,
  updatePlatformVariant,
  deletePlatformVariant,
  validateContentItem,
  sendContentForApproval,
  generateContentSuggestions,
  suggestVariantFixes,
  bulkGenerateContent,
  repurposeContent,
  RepurposeDraft,
  createContentItem,
  MeResponse,
  MediaAsset,
  SocialAccount,
  ContentItem,
  PlatformPostVariant,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';
import { useTranslations, useLocale } from 'next-intl';

export default function ContentStudioPage() {
  const router = useRouter();
  const { confirm } = useDialog();
  const t = useTranslations('Content');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [data, setData] = useState<MeResponse | null>(null);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaAsset[]>([]);
  
  // Content Items
  const [contentList, setContentList] = useState<ContentItem[]>([]);
  const [selectedContent, setSelectedContent] = useState<ContentItem | null>(null);
  
  // View states: 'list' | 'create' | 'edit'
  const [viewMode, setViewMode] = useState<'list' | 'editor'>('list');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields (Base Content)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contentType, setContentType] = useState('short_video');
  const [primaryMediaAssetId, setPrimaryMediaAssetId] = useState('');
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [mediaSearch, setMediaSearch] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Form Fields (Variant Edit)
  const [activeVariantId, setActiveVariantId] = useState<string | null>(null);
  const [variantTitle, setVariantTitle] = useState('');
  const [variantDescription, setVariantDescription] = useState('');
  const [variantCaption, setVariantCaption] = useState('');
  const [variantHashtags, setVariantHashtags] = useState('');
  const [ytVisibility, setYtVisibility] = useState('private');
  const [ytMadeForKids, setYtMadeForKids] = useState(false);

  // Variant Add State
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [addingVariant, setAddingVariant] = useState(false);

  // Variant Remove State (confirmation modal)
  const [variantToRemove, setVariantToRemove] = useState<PlatformPostVariant | null>(null);
  const [removingVariant, setRemovingVariant] = useState(false);

  // Validation State
  const [validationResult, setValidationResult] = useState<{
    isValid: boolean;
    errors: { variantId?: string; field?: string; message: string }[];
  } | null>(null);
  const [validating, setValidating] = useState(false);
  const [fixingVariantId, setFixingVariantId] = useState<string | null>(null);
  const [sendingForApproval, setSendingForApproval] = useState(false);

  // Bulk AI generation state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkType, setBulkType] = useState<'caption' | 'tags' | 'both'>('both');
  const [bulkGenerating, setBulkGenerating] = useState(false);

  // Repurpose content state
  const [repurposeOpen, setRepurposeOpen] = useState(false);
  const [repurposeSource, setRepurposeSource] = useState<'url' | 'text'>('url');
  const [repurposeInput, setRepurposeInput] = useState('');
  const [repurposeLoading, setRepurposeLoading] = useState(false);
  const [repurposeDrafts, setRepurposeDrafts] = useState<RepurposeDraft[]>([]);
  const [repurposeError, setRepurposeError] = useState<string | null>(null);
  const [savingDraftPlatform, setSavingDraftPlatform] = useState<string | null>(null);

  // Move content state
  const [movingItemId, setMovingItemId] = useState<string | null>(null);
  const [moveTargetWorkspaceId, setMoveTargetWorkspaceId] = useState('');
  const [moveLoading, setMoveLoading] = useState(false);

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
        // Load contents
        const [contentsRes, mediaRes, accountsRes] = await Promise.all([
          getContentItems(activeWorkspace.id),
          getMedia(activeWorkspace.id),
          getSocialAccounts(activeWorkspace.id),
        ]);

        setContentList(contentsRes.content);
        setMediaItems(mediaRes.media);
        setSocialAccounts(accountsRes.accounts);
      }
    } catch (err) {
      // Redirect to login only on a genuine 401; a transient error on a secondary
      // endpoint must not bounce an authenticated user out of the app.
      if (isAuthError(err)) {
        router.push('/login');
      } else {
        setGlobalError(t('loadError'));
      }
    } finally {
      setLoading(false);
    }
  }

  async function refreshList() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    try {
      const res = await getContentItems(activeWorkspace.id);
      setContentList(res.content);
    } catch (err) {
      setGlobalError(t('refreshError'));
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => (prev.size === contentList.length ? new Set() : new Set(contentList.map((item) => item.id))));
  }

  async function handleBulkGenerate() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || selectedIds.size === 0) return;
    setBulkGenerating(true);
    setGlobalError(null);
    try {
      const res = await bulkGenerateContent(activeWorkspace.id, {
        contentItemIds: Array.from(selectedIds),
        type: bulkType,
      });
      const failed = res.results.filter((r) => !r.success).length;
      setSuccessMessage(
        failed > 0
          ? t('bulkGeneratePartial', { done: res.results.length - failed, total: res.results.length, failed })
          : t('bulkGenerateSuccess', { count: res.results.length }),
      );
      setSelectedIds(new Set());
      await refreshList();
    } catch (err) {
      setGlobalError(t('bulkGenerateError'));
    } finally {
      setBulkGenerating(false);
    }
  }

  async function handleRepurpose() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !repurposeInput.trim()) return;
    setRepurposeLoading(true);
    setRepurposeError(null);
    setRepurposeDrafts([]);
    try {
      const res = await repurposeContent(activeWorkspace.id, { source: repurposeSource, content: repurposeInput.trim() });
      setRepurposeDrafts(res.drafts);
    } catch (err) {
      setRepurposeError(t('repurposeFetchError'));
    } finally {
      setRepurposeLoading(false);
    }
  }

  async function handleSaveDraft(draft: RepurposeDraft) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    setSavingDraftPlatform(draft.platform);
    try {
      await createContentItem(activeWorkspace.id, {
        title: draft.title,
        description: draft.caption,
        contentType: 'image_post',
        tags: draft.hashtags,
      });
      setSuccessMessage(t('draftSaved', { platform: draft.platform }));
      setRepurposeDrafts((prev) => prev.filter((d) => d.platform !== draft.platform));
      await refreshList();
    } catch (err) {
      setGlobalError(t('draftSaveError'));
    } finally {
      setSavingDraftPlatform(null);
    }
  }

  async function handleUpdateBasePost(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t !== '');

      const res = await updateContentItem(activeWorkspace.id, selectedContent.id, {
        title,
        description,
        contentType,
        primaryMediaAssetId: primaryMediaAssetId || undefined,
        tags,
      });

      setSuccessMessage(t('basePostSaved'));
      setSelectedContent(res.content);
      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('updatePostError'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePost(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    if (!(await confirm(t('deleteConfirm'), { danger: true, confirmText: tCommon('delete') }))) return;

    setGlobalError(null);
    setSuccessMessage(null);

    try {
      await deleteContentItem(activeWorkspace.id, id);
      setSuccessMessage(t('postDeleted'));
      if (selectedContent?.id === id) {
        setViewMode('list');
        setSelectedContent(null);
      }
      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('deletePostError'));
    }
  }

  async function handleMoveContent(itemId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !moveTargetWorkspaceId) return;

    setMoveLoading(true);
    setGlobalError(null);
    try {
      await moveContentItem(activeWorkspace.id, itemId, moveTargetWorkspaceId);
      setSuccessMessage(t('contentMoved'));
      setMovingItemId(null);
      setMoveTargetWorkspaceId('');
      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('moveError'));
    } finally {
      setMoveLoading(false);
    }
  }

  // --- Platform Variants Actions ---

  async function handleAddVariant() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent || !selectedAccountId) return;

    const account = socialAccounts.find((a) => a.id === selectedAccountId);
    if (!account) return;

    setGlobalError(null);
    setAddingVariant(true);

    try {
      await createPlatformVariant(activeWorkspace.id, selectedContent.id, {
        socialAccountId: selectedAccountId,
        platform: account.platform as any,
        postType: account.platform === 'youtube' ? 'short' : 'post',
        title: selectedContent.title,
        description: selectedContent.description || '',
        caption: selectedContent.description || '',
      });

      // Reload content details
      const detail = await getContentItemDetails(activeWorkspace.id, selectedContent.id);
      setSelectedContent(detail.content);
      setSelectedAccountId('');
      setSuccessMessage(t('variantAdded', { name: account.name }));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('addVariantError'));
    } finally {
      setAddingVariant(false);
    }
  }

  async function handleRemoveVariant() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent || !variantToRemove) return;

    setGlobalError(null);
    setRemovingVariant(true);

    try {
      await deletePlatformVariant(activeWorkspace.id, selectedContent.id, variantToRemove.id);
      if (activeVariantId === variantToRemove.id) {
        setActiveVariantId(null);
      }
      // Reload content details
      const detail = await getContentItemDetails(activeWorkspace.id, selectedContent.id);
      setSelectedContent(detail.content);
      setSuccessMessage(t('variantRemoved'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('removeVariantError'));
    } finally {
      setRemovingVariant(false);
      setVariantToRemove(null);
    }
  }

  function handleSelectVariantToEdit(variant: PlatformPostVariant) {
    setActiveVariantId(variant.id);
    setVariantTitle(variant.title || '');
    setVariantDescription(variant.description || '');
    setVariantCaption(variant.caption || '');
    setVariantHashtags(variant.hashtags ? variant.hashtags.join(', ') : '');
    setYtVisibility(variant.platformSettings?.privacyStatus || 'private');
    setYtMadeForKids(variant.platformSettings?.madeForKids === true);
  }

  async function handleSaveVariantChanges(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent || !activeVariantId) return;

    setGlobalError(null);
    setSaving(true);

    try {
      const hashtags = variantHashtags
        .split(',')
        .map((h) => h.trim().replace(/^#/, ''))
        .filter((h) => h !== '');

      const platformSettings: Record<string, any> = {};
      const targetVariant = selectedContent.variants.find((v) => v.id === activeVariantId);

      if (targetVariant?.platform === 'youtube') {
        platformSettings.privacyStatus = ytVisibility;
        platformSettings.madeForKids = ytMadeForKids;
      }

      await updatePlatformVariant(activeWorkspace.id, selectedContent.id, activeVariantId, {
        title: variantTitle || undefined,
        description: variantDescription || undefined,
        caption: variantCaption || undefined,
        hashtags: hashtags.length > 0 ? hashtags : undefined,
        platformSettings: Object.keys(platformSettings).length > 0 ? platformSettings : undefined,
      });

      // Reload content details
      const detail = await getContentItemDetails(activeWorkspace.id, selectedContent.id);
      setSelectedContent(detail.content);
      setActiveVariantId(null);
      setSuccessMessage(t('variantUpdated'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('updateVariantError'));
    } finally {
      setSaving(false);
    }
  }

  // --- Validation ---

  async function handleRunValidation() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent) return;

    setGlobalError(null);
    setValidating(true);

    try {
      const res = await validateContentItem(activeWorkspace.id, selectedContent.id);
      setValidationResult(res);
      
      // Reload details to update validationStatus badges in UI
      const detail = await getContentItemDetails(activeWorkspace.id, selectedContent.id);
      setSelectedContent(detail.content);
      
      if (res.isValid) {
        setSuccessMessage(t('validationPassed'));
      } else {
        setGlobalError(t('validationFailed'));
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('validateError'));
    } finally {
      setValidating(false);
    }
  }

  async function handleSendForApproval() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setSendingForApproval(true);

    try {
      const res = await sendContentForApproval(activeWorkspace.id, selectedContent.id);
      setSelectedContent({ ...selectedContent, ...res.content });
      setSuccessMessage(t('sentForApproval'));
      await refreshList();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('sendApprovalError'));
    } finally {
      setSendingForApproval(false);
    }
  }

  async function handleSuggestFixes(variantId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !selectedContent) return;

    setGlobalError(null);
    setFixingVariantId(variantId);

    try {
      const res = await suggestVariantFixes(activeWorkspace.id, selectedContent.id, variantId);

      setActiveVariantId(variantId);
      const variant = selectedContent.variants.find((v) => v.id === variantId);
      if (variant) {
        setVariantTitle(res.fixedFields.title ?? variant.title ?? '');
        setVariantDescription(res.fixedFields.description ?? variant.description ?? '');
        setVariantCaption(res.fixedFields.caption ?? variant.caption ?? '');
      }

      if (res.message) {
        setSuccessMessage(res.message);
      } else if (res.unresolved.length > 0) {
        setGlobalError(t('manualFixRequired', { issues: res.unresolved.join(' ') }));
      } else {
        setSuccessMessage(t('aiFixesApplied'));
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('suggestFixesError'));
    } finally {
      setFixingVariantId(null);
    }
  }

  async function handleGenerateBaseSuggestions() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setGeneratingAi(true);

    try {
      const res = await generateContentSuggestions(activeWorkspace.id, {
        title,
        description,
        contentType,
        tags: parseTags(tagsInput),
        tone: 'professional',
      });

      setTitle(res.suggestions.title);
      setDescription(res.suggestions.description);
      setTagsInput(res.suggestions.hashtags.join(', '));
      setSuccessMessage(t('aiSuggestionsBase'));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('generateSuggestionsError'));
    } finally {
      setGeneratingAi(false);
    }
  }

  async function handleGenerateVariantSuggestions(variant: PlatformPostVariant) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setGeneratingAi(true);

    try {
      const res = await generateContentSuggestions(activeWorkspace.id, {
        title: variantTitle || title,
        description: variantDescription || variantCaption || description,
        contentType,
        platform: variant.platform,
        tags: parseTags(`${tagsInput}, ${variantHashtags}`),
        tone: variant.platform === 'youtube' ? 'professional' : 'energetic',
      });

      if (variant.platform === 'youtube') {
        setVariantTitle(res.suggestions.title);
        setVariantDescription(res.suggestions.description);
      } else {
        setVariantCaption(res.suggestions.caption);
        setVariantHashtags(res.suggestions.hashtags.join(', '));
      }

      setSuccessMessage(t('aiSuggestionsVariant', { platform: variant.platform }));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('generateSuggestionsError'));
    } finally {
      setGeneratingAi(false);
    }
  }

  function parseTags(value: string): string[] {
    return value
      .split(',')
      .map((tag) => tag.trim().replace(/^#/, ''))
      .filter(Boolean);
  }

  function openStudioEditor(item: ContentItem) {
    setSelectedContent(item);
    setTitle(item.title);
    setDescription(item.description || '');
    setContentType(item.contentType);
    setPrimaryMediaAssetId(item.primaryMediaAssetId || '');
    setTagsInput(item.tags ? item.tags.join(', ') : '');
    
    // Reset variant fields
    setActiveVariantId(null);
    setValidationResult(null);
    setViewMode('editor');
  }

  // Filters media selector by content type compatibility
  const filteredMedia = mediaItems.filter((item) => {
    if (contentType === 'short_video' || contentType === 'video_post') {
      return item.type === 'video';
    }
    if (contentType === 'image_post') {
      return item.type === 'image';
    }
    return true;
  });
  const selectedMedia = mediaItems.find((m) => m.id === primaryMediaAssetId);
  const pickerMedia = filteredMedia.filter((m) =>
    m.originalFilename.toLowerCase().includes(mediaSearch.trim().toLowerCase()),
  );

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600 dark:text-[#A6ADCC]">{t('loadingStudio')}</p>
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

          {viewMode === 'list' && (
            <div className="flex gap-2">
              <button
                onClick={() => setRepurposeOpen(true)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 text-center"
              >
                {t('repurposeButton')}
              </button>
              <button
                onClick={() => router.push('/dashboard/content/compose')}
                className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105 text-center"
              >
                {t('createNewPost')}
              </button>
            </div>
          )}
        </header>

        {repurposeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('repurposeModalTitle')}</h3>
                <button
                  onClick={() => {
                    setRepurposeOpen(false);
                    setRepurposeDrafts([]);
                    setRepurposeInput('');
                    setRepurposeError(null);
                  }}
                  className="text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
                {t('repurposeModalDesc')}
              </p>

              <div className="mt-4 flex gap-2 text-sm">
                <label className="flex items-center gap-1.5">
                  <input type="radio" checked={repurposeSource === 'url'} onChange={() => setRepurposeSource('url')} />
                  {t('urlLabel')}
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="radio" checked={repurposeSource === 'text'} onChange={() => setRepurposeSource('text')} />
                  {t('textLabel')}
                </label>
              </div>

              {repurposeSource === 'url' ? (
                <input
                  value={repurposeInput}
                  onChange={(e) => setRepurposeInput(e.target.value)}
                  placeholder={t('urlPlaceholder')}
                  className="mt-2 w-full rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                />
              ) : (
                <textarea
                  value={repurposeInput}
                  onChange={(e) => setRepurposeInput(e.target.value)}
                  placeholder={t('textPlaceholder')}
                  rows={5}
                  className="mt-2 w-full rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                />
              )}

              {repurposeError && <p className="mt-2 text-sm text-red-700">{repurposeError}</p>}

              <button
                onClick={handleRepurpose}
                disabled={repurposeLoading || !repurposeInput.trim()}
                className="mt-3 rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105 disabled:opacity-50"
              >
                {repurposeLoading ? t('generating') : t('generatePlatformVersions')}
              </button>

              {repurposeDrafts.length > 0 && (
                <div className="mt-5 space-y-3">
                  {repurposeDrafts.map((draft) => (
                    <div key={draft.platform} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-violet-700">{draft.platform}</span>
                        <button
                          onClick={() => handleSaveDraft(draft)}
                          disabled={savingDraftPlatform === draft.platform}
                          className="rounded border border-slate-300 dark:border-[#2A3050] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-100 dark:hover:bg-[#232A45] disabled:opacity-50"
                        >
                          {savingDraftPlatform === draft.platform ? t('savingDraft') : t('saveAsDraft')}
                        </button>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{draft.title}</p>
                      <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC] whitespace-pre-wrap">{draft.caption}</p>
                      <p className="mt-1 text-xs text-slate-400">{draft.hashtags.map((h) => `#${h}`).join(' ')}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Remove variant confirmation modal */}
        {variantToRemove && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('removeVariantTitle')}</h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">
                    {t('removeVariantIntro')}{' '}
                    <span className="font-semibold text-slate-900">
                      {variantToRemove.socialAccount?.name || t('unknownChannel')}
                    </span>{' '}
                    <span className="uppercase text-xs font-mono px-1.5 py-0.5 rounded bg-violet-50 border border-violet-100 text-violet-700">
                      {variantToRemove.platform}
                    </span>
                    .
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                    {t('removeVariantWarning')}
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => setVariantToRemove(null)}
                  disabled={removingVariant}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {tCommon('cancel')}
                </button>
                <button
                  onClick={handleRemoveVariant}
                  disabled={removingVariant}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-red-700 disabled:opacity-50"
                >
                  {removingVariant ? t('removing') : t('removeVariant')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Global Messages */}
        {successMessage && (
          <div className="rounded-lg bg-violet-50 border border-violet-200 p-4 text-sm text-violet-800 flex justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="font-semibold hover:text-violet-950">✕</button>
          </div>
        )}

        {globalError && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex justify-between">
            <span>{globalError}</span>
            <button onClick={() => setGlobalError(null)} className="font-semibold hover:text-red-950">✕</button>
          </div>
        )}

        {/* VIEW 1: DRAFTS LIST */}
        {viewMode === 'list' && (
          <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('postDrafts')}</h2>

            {selectedIds.size > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-violet-50 border border-violet-200 p-3 text-sm">
                <span className="font-medium text-violet-900">{t('selectedCount', { count: selectedIds.size })}</span>
                <select
                  value={bulkType}
                  onChange={(e) => setBulkType(e.target.value as 'caption' | 'tags' | 'both')}
                  className="rounded border border-violet-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="both">{t('bulkBoth')}</option>
                  <option value="caption">{t('bulkCaption')}</option>
                  <option value="tags">{t('bulkTags')}</option>
                </select>
                <button
                  onClick={handleBulkGenerate}
                  disabled={bulkGenerating}
                  className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-800 disabled:opacity-50"
                >
                  {bulkGenerating ? t('generating') : t('bulkGenerateButton')}
                </button>
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="text-xs font-medium text-violet-700 hover:underline"
                >
                  {t('deselectAll')}
                </button>
              </div>
            )}

            {contentList.length === 0 ? (
              <div className="text-center p-8 border border-dashed border-slate-200 rounded-lg">
                <p className="text-sm font-medium text-slate-900">{t('emptyTitle')}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
                  {t('emptyDesc')}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-500">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-700 font-bold border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-3 w-8">
                        <input
                          type="checkbox"
                          checked={selectedIds.size === contentList.length && contentList.length > 0}
                          onChange={toggleSelectAll}
                        />
                      </th>
                      <th className="px-4 py-3">{t('colInternalTitle')}</th>
                      <th className="px-4 py-3">{t('colType')}</th>
                      <th className="px-4 py-3">{t('colStatus')}</th>
                      <th className="px-4 py-3">{t('colMedia')}</th>
                      <th className="px-4 py-3">{t('colVariants')}</th>
                      <th className="px-4 py-3">{t('colLastUpdated')}</th>
                      <th className="px-4 py-3 text-right">{t('colActions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contentList.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(item.id)}
                            onChange={() => toggleSelected(item.id)}
                          />
                        </td>
                        <td className="px-4 py-4 font-semibold text-slate-900">
                          {item.title}
                          {item.description && (
                            <span className="block text-xs font-normal text-slate-400 mt-0.5 truncate max-w-xs">
                              {item.description}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 capitalize text-xs font-mono">
                          {item.contentType.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            item.status === 'scheduled' ? 'bg-blue-100 text-blue-800' :
                            item.status === 'published' ? 'bg-green-100 text-green-800' :
                            item.status === 'pending_approval' ? 'bg-yellow-100 text-yellow-800' :
                            item.status === 'draft' ? 'bg-slate-100 text-slate-700 dark:bg-[#1C2340] dark:text-[#A6ADCC]' :
                            'bg-slate-100 text-slate-700 dark:bg-[#1C2340] dark:text-[#A6ADCC]'
                          }`}>
                            {item.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          {item.primaryMediaAsset ? (
                            <div className="flex items-center gap-2">
                              {item.primaryMediaAsset.type === 'image' ? (
                                <img
                                  className="h-8 w-8 object-cover rounded bg-slate-100"
                                  src={item.primaryMediaAsset.fileUrl}
                                  alt=""
                                />
                              ) : (
                                <div className="h-8 w-8 rounded bg-violet-50 border border-violet-100 flex items-center justify-center text-violet-700 text-xs">
                                  🎥
                                </div>
                              )}
                              <span className="text-xs truncate max-w-[120px]" title={item.primaryMediaAsset.originalFilename}>
                                {item.primaryMediaAsset.originalFilename}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-[#A6ADCC] italic">{tCommon('none')}</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                            {t('variantCount', { count: (item.variants ?? []).length })}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          {new Date(item.updatedAt).toLocaleString(locale)}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openStudioEditor(item)}
                              className="rounded border border-slate-300 dark:border-[#2A3050] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-100 dark:hover:bg-[#232A45]"
                            >
                              {tCommon('edit')}
                            </button>
                            {(data?.workspaces.length ?? 0) > 1 && (
                              <button
                                onClick={() => { setMovingItemId(item.id); setMoveTargetWorkspaceId(''); }}
                                className="rounded border border-slate-300 dark:border-[#2A3050] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-100 dark:hover:bg-[#232A45]"
                              >
                                {t('moveButton')}
                              </button>
                            )}
                            <button
                              onClick={() => handleDeletePost(item.id)}
                              className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              {tCommon('delete')}
                            </button>
                          </div>
                          {movingItemId === item.id && (
                            <div className="mt-2 flex items-center gap-2 justify-end">
                              <select
                                value={moveTargetWorkspaceId}
                                onChange={(e) => setMoveTargetWorkspaceId(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              >
                                <option value="">{t('selectWorkspace')}</option>
                                {data?.workspaces
                                  .filter((w) => w.id !== pickActiveWorkspace(data.workspaces)?.id)
                                  .map((w) => (
                                    <option key={w.id} value={w.id}>{w.name}</option>
                                  ))}
                              </select>
                              <button
                                onClick={() => handleMoveContent(item.id)}
                                disabled={!moveTargetWorkspaceId || moveLoading}
                                className="rounded bg-violet-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-violet-800 disabled:opacity-50"
                              >
                                {moveLoading ? '...' : t('moveButton')}
                              </button>
                              <button
                                onClick={() => setMovingItemId(null)}
                                className="text-xs text-slate-500 hover:text-slate-700"
                              >
                                {tCommon('cancel')}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* VIEW 2: CONTENT STUDIO EDITOR */}
        {viewMode === 'editor' && (
          <div className="grid gap-6 md:grid-cols-3 items-start">
            
            {/* Column 1 & 2: Main Editor */}
            <div className="grid gap-6 md:col-span-2">
              
              {/* Back Link */}
              <div className="flex justify-between items-center bg-white border border-slate-200 p-4 rounded-lg shadow-sm">
                <button
                  onClick={() => {
                    setViewMode('list');
                    setSelectedContent(null);
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  &larr; {t('backToDrafts')}
                </button>
                <div className="flex gap-2">
                  {selectedContent && (
                    <>
                      <button
                        onClick={handleRunValidation}
                        disabled={validating}
                        className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {validating ? t('validating') : t('validatePost')}
                      </button>
                      <button
                        onClick={() => handleDeletePost(selectedContent.id)}
                        className="rounded border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        {t('deleteDraft')}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Base Information Form */}
              <form
                onSubmit={handleUpdateBasePost}
                className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm grid gap-4"
              >
                <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('editBasicInfo')}</h2>

                <div className="rounded-lg border border-violet-100 bg-violet-50/60 p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold text-violet-950">{t('aiAssistant')}</p>
                    <p className="text-xs text-violet-700">
                      {t('aiAssistantDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateBaseSuggestions}
                    disabled={generatingAi || (!title.trim() && !description.trim())}
                    className="rounded border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50"
                  >
                    {generatingAi ? t('generating') : t('generateDraft')}
                  </button>
                </div>
                
                <label className="grid gap-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                  {t('internalTitleLabel')}
                  <input
                    className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    value={title}
                    placeholder={t('internalTitlePlaceholder')}
                  />
                </label>

                <label className="grid gap-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                  {t('descriptionLabel')}
                  <textarea
                    rows={2}
                    className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                    onChange={(e) => setDescription(e.target.value)}
                    value={description}
                    placeholder={t('descriptionPlaceholder')}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                    {t('contentTypeLabel')}
                    <select
                      className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                      onChange={(e) => {
                        setContentType(e.target.value);
                        // Reset media asset if switching formats
                        setPrimaryMediaAssetId('');
                      }}
                      value={contentType}
                    >
                      <option value="short_video">{t('contentTypeShortVideo')}</option>
                      <option value="video_post">{t('contentTypeVideoPost')}</option>
                      <option value="image_post">{t('contentTypeImagePost')}</option>
                    </select>
                  </label>

                  <div className="grid gap-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC] min-w-0">
                    <span>{t('mediaFileLabel')}</span>
                    <button
                      type="button"
                      onClick={() => { setMediaSearch(''); setMediaPickerOpen(true); }}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm text-left hover:border-violet-400 min-w-0"
                    >
                      <span className={`truncate ${selectedMedia ? '' : 'text-slate-400 dark:text-[#7B82A8]'}`}>
                        {selectedMedia ? selectedMedia.originalFilename : t('chooseMediaFile')}
                      </span>
                      <svg className="w-4 h-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
                    </button>
                  </div>
                </div>

                <label className="grid gap-2 text-sm font-medium text-slate-700 dark:text-[#A6ADCC]">
                  {t('tagsLabel')}
                  <input
                    className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                    onChange={(e) => setTagsInput(e.target.value)}
                    value={tagsInput}
                    placeholder={t('tagsPlaceholder')}
                  />
                </label>

                {/* Selected Media Thumbnail Preview */}
                {primaryMediaAssetId && (
                  <div className="border border-slate-100 rounded-lg p-3 bg-slate-50 flex items-center gap-4">
                    {mediaItems.find((m) => m.id === primaryMediaAssetId)?.type === 'image' ? (
                      <img
                        className="h-16 w-16 shrink-0 object-contain rounded bg-white border border-slate-200"
                        src={mediaItems.find((m) => m.id === primaryMediaAssetId)?.fileUrl}
                        alt=""
                      />
                    ) : (
                      <div className="h-16 w-16 shrink-0 rounded bg-violet-50 border border-violet-100 flex items-center justify-center text-violet-700 text-2xl">
                        🎥
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {mediaItems.find((m) => m.id === primaryMediaAssetId)?.originalFilename}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {t('mimeLabel', { type: mediaItems.find((m) => m.id === primaryMediaAssetId)?.mimeType ?? '' })}
                      </p>
                    </div>
                  </div>
                )}

                {mediaPickerOpen && (
                  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#A855F7] to-[#EC4899]/50 backdrop-blur-sm" onClick={() => setMediaPickerOpen(false)} />
                    <div className="relative flex w-full max-w-2xl max-h-[80vh] flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-[#2A3050] dark:bg-[#151A2B]">
                      <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-[#232A45] p-4">
                        <h3 className="text-sm font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('chooseMediaFile')}</h3>
                        <button type="button" onClick={() => setMediaPickerOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-[#E1E5F5]" aria-label={tCommon('close')}>✕</button>
                      </div>
                      <div className="border-b border-slate-200 dark:border-[#232A45] p-4">
                        <input
                          autoFocus
                          value={mediaSearch}
                          onChange={(e) => setMediaSearch(e.target.value)}
                          placeholder={t('mediaSearchPlaceholder')}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF]"
                        />
                      </div>
                      <div className="flex-1 overflow-y-auto p-4">
                        {pickerMedia.length === 0 ? (
                          <p className="py-10 text-center text-sm text-slate-500 dark:text-[#A6ADCC]">{t('mediaEmpty')}</p>
                        ) : (
                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {pickerMedia.map((m) => {
                              const active = m.id === primaryMediaAssetId;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => { setPrimaryMediaAssetId(m.id); setMediaPickerOpen(false); }}
                                  className={`overflow-hidden rounded-lg border text-left transition-colors ${active ? 'border-violet-500 ring-2 ring-violet-500/30' : 'border-slate-200 hover:border-violet-400 dark:border-[#2A3050]'}`}
                                >
                                  <div className="flex aspect-square items-center justify-center overflow-hidden bg-slate-100 dark:bg-[#1C2340]">
                                    {m.type === 'image' ? (
                                      <img src={m.thumbnailUrl || m.fileUrl} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                      <span className="text-3xl">🎥</span>
                                    )}
                                  </div>
                                  <div className="min-w-0 p-2">
                                    <p className="truncate text-xs font-medium text-slate-800 dark:text-[#E1E5F5]">{m.originalFilename}</p>
                                    <p className="text-[10px] uppercase text-slate-400">{m.type}</p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-200 dark:border-[#232A45] p-4">
                        <button type="button" onClick={() => { setPrimaryMediaAssetId(''); setMediaPickerOpen(false); }} className="text-xs text-slate-500 hover:text-red-600 dark:text-[#A6ADCC]">{t('clearSelection')}</button>
                        <button type="button" onClick={() => setMediaPickerOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A3050] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]">{tCommon('close')}</button>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2.5 font-semibold text-sm text-white disabled:opacity-60 hover:brightness-105"
                >
                  {saving ? t('saving') : t('saveBasePost')}
                </button>
              </form>

              {/* Platform Post Variants list */}
              {selectedContent && (
                <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm grid gap-4">
                  <div className="flex justify-between items-center">
                    <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('platformVariants')}</h2>
                    <span className="text-xs font-medium text-slate-400">{t('platformVariantsHint')}</span>
                  </div>

                  {/* Add variant control */}
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 flex flex-col sm:flex-row gap-3 items-end">
                    <label className="flex-1 min-w-0 grid gap-1.5 text-xs font-semibold text-slate-700">
                      {t('connectedProfileLabel')}
                      <select
                        className="w-full min-w-0 truncate rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm bg-white"
                        onChange={(e) => setSelectedAccountId(e.target.value)}
                        value={selectedAccountId}
                      >
                        <option value="">{t('selectConnectedChannel')}</option>
                        {socialAccounts
                          .filter((acc) => !(selectedContent.variants ?? []).some((v) => v.socialAccountId === acc.id))
                          .map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name} ({acc.platform.toUpperCase()})
                            </option>
                          ))}
                      </select>
                    </label>
                    <button
                      onClick={handleAddVariant}
                      disabled={addingVariant || !selectedAccountId}
                      className="rounded-lg bg-violet-700 hover:bg-violet-800 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap"
                    >
                      {addingVariant ? t('adding') : t('addVariant')}
                    </button>
                  </div>

                  {/* Active Variants list */}
                  {(selectedContent.variants ?? []).length === 0 ? (
                    <p className="text-sm text-slate-500 italic text-center p-4">
                      {t('noVariants')}
                    </p>
                  ) : (
                    <div className="grid gap-3">
                      {(selectedContent.variants ?? []).map((v) => {
                        const isEditingThis = activeVariantId === v.id;
                        return (
                          <div key={v.id} className="border border-slate-200 rounded-lg p-4 flex flex-col gap-3 hover:shadow-sm">
                            <div className="flex justify-between items-start">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-slate-900 text-sm">
                                    {v.socialAccount?.name || t('unknownChannel')}
                                  </span>
                                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-violet-50 border border-violet-100 text-violet-700">
                                    {v.platform} ({v.postType})
                                  </span>
                                  {v.validationStatus && (
                                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                      v.validationStatus === 'valid'
                                        ? 'bg-violet-100 text-violet-800'
                                        : v.validationStatus === 'invalid'
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-slate-100 text-slate-800'
                                    }`}>
                                      {v.validationStatus}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-400 mt-1 truncate max-w-sm">
                                  {v.platform === 'youtube'
                                    ? t('variantSummaryYoutube', { title: v.title || t('noneParens'), visibility: v.platformSettings?.privacyStatus || 'private' })
                                    : t('variantSummaryDefault', { caption: v.caption || t('noneParens') })}
                                </p>
                              </div>
                              
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleSelectVariantToEdit(v)}
                                  className="rounded border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                                >
                                  {isEditingThis ? t('editing') : t('configure')}
                                </button>
                                <button
                                  onClick={() => setVariantToRemove(v)}
                                  className="rounded border border-red-100 bg-white hover:bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
                                >
                                  {t('remove')}
                                </button>
                              </div>
                            </div>

                            {/* Editing variant nested block */}
                            {isEditingThis && (
                              <form onSubmit={handleSaveVariantChanges} className="mt-3 border-t border-slate-100 pt-4 grid gap-3">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">{t('configurePostSettings')}</h3>
                                  <button
                                    type="button"
                                    onClick={() => handleGenerateVariantSuggestions(v)}
                                    disabled={generatingAi}
                                    className="rounded border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
                                  >
                                    {generatingAi ? t('generating') : t('aiSuggest')}
                                  </button>
                                </div>
                                
                                {v.platform === 'youtube' ? (
                                  <>
                                    <label className="grid gap-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC]">
                                      {t('ytTitleLabel')}
                                      <input
                                        className="rounded border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm"
                                        maxLength={100}
                                        onChange={(e) => setVariantTitle(e.target.value)}
                                        value={variantTitle}
                                      />
                                    </label>
                                    <label className="grid gap-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC]">
                                      {t('ytDescriptionLabel')}
                                      <textarea
                                        rows={3}
                                        maxLength={5000}
                                        className="rounded border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm"
                                        onChange={(e) => setVariantDescription(e.target.value)}
                                        value={variantDescription}
                                      />
                                    </label>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                      <label className="grid gap-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC]">
                                        {t('visibilityLabel')}
                                        <select
                                          className="rounded border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm bg-white"
                                          onChange={(e) => setYtVisibility(e.target.value)}
                                          value={ytVisibility}
                                        >
                                          <option value="private">{t('visibilityPrivate')}</option>
                                          <option value="unlisted">{t('visibilityUnlisted')}</option>
                                          <option value="public">{t('visibilityPublic')}</option>
                                        </select>
                                      </label>
                                      <label className="grid gap-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC]">
                                        {t('audienceLabel')}
                                        <select
                                          className="rounded border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm bg-white"
                                          onChange={(e) => setYtMadeForKids(e.target.value === 'true')}
                                          value={ytMadeForKids ? 'true' : 'false'}
                                        >
                                          <option value="false">{t('madeForKidsNo')}</option>
                                          <option value="true">{t('madeForKidsYes')}</option>
                                        </select>
                                      </label>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <label className="grid gap-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC]">
                                      {t('captionLabel')}
                                      <textarea
                                        rows={3}
                                        className="rounded border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm"
                                        onChange={(e) => setVariantCaption(e.target.value)}
                                        value={variantCaption}
                                      />
                                    </label>
                                    <label className="grid gap-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC]">
                                      {t('hashtagsLabel')}
                                      <input
                                        className="rounded border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm"
                                        onChange={(e) => setVariantHashtags(e.target.value)}
                                        value={variantHashtags}
                                        placeholder={t('hashtagsPlaceholder')}
                                      />
                                    </label>
                                  </>
                                )}

                                <div className="flex gap-2 justify-end mt-2">
                                  <button
                                    type="button"
                                    onClick={() => setActiveVariantId(null)}
                                    className="rounded border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                                  >
                                    {tCommon('cancel')}
                                  </button>
                                  <button
                                    type="submit"
                                    className="rounded bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 px-3 py-1.5 text-xs font-semibold text-white"
                                  >
                                    {t('saveChanges')}
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Column 3: Sidebar Validation & Diagnostics */}
            <div className="grid gap-6">
              
              {/* Validation panel */}
              <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-3">{t('validationPanelTitle')}</h2>
                
                {selectedContent ? (
                  <div className="grid gap-4">
                    <p className="text-xs text-slate-600">
                      {t('validationPanelDesc')}
                    </p>
                    
                    <button
                      onClick={handleRunValidation}
                      disabled={validating}
                      className="w-full rounded-lg bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white font-semibold text-sm py-2"
                    >
                      {validating ? t('runningAudits') : t('runDiagnostics')}
                    </button>

                    {validationResult ? (
                      <div className="border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-2 mb-3">
                          <span className={`h-2.5 w-2.5 rounded-full ${validationResult.isValid ? 'bg-violet-500' : 'bg-red-500'}`} />
                          <span className="font-semibold text-xs text-slate-900 uppercase">
                            {validationResult.isValid ? t('postValid') : t('postFailsAudits')}
                          </span>
                        </div>

                        {validationResult.errors.length === 0 ? (
                          <div className="rounded bg-violet-50 text-violet-800 text-xs p-3 font-medium">
                            {t('validationSuccess')}
                          </div>
                        ) : (
                          <>
                            <ul className="grid gap-2">
                              {validationResult.errors.map((err, i) => (
                                <li key={i} className="rounded bg-red-50 border border-red-100 text-red-900 text-xs p-3">
                                  {err.variantId && (
                                    <span className="block font-bold uppercase text-[9px] text-red-700 tracking-wider mb-1">
                                      {t('variantIssue')}
                                    </span>
                                  )}
                                  <span className="font-medium">{err.message}</span>
                                </li>
                              ))}
                            </ul>

                            {Array.from(new Set(validationResult.errors.map((e) => e.variantId).filter((id): id is string => !!id))).map((variantId) => (
                              <button
                                key={variantId}
                                onClick={() => handleSuggestFixes(variantId)}
                                disabled={fixingVariantId === variantId}
                                className="mt-2 w-full rounded-lg border border-violet-200 text-violet-700 hover:bg-violet-50 disabled:opacity-60 font-semibold text-xs py-2"
                              >
                                {fixingVariantId === variantId
                                  ? t('suggestingFixes')
                                  : t('suggestFixesFor', { platform: selectedContent?.variants.find((v) => v.id === variantId)?.platform || t('variantFallback') })}
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 dark:text-[#A6ADCC] italic text-center py-2 border border-dashed border-slate-200 rounded">
                        {t('auditsNotRun')}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-[#A6ADCC] italic">
                    {t('createDraftFirst')}
                  </p>
                )}
              </div>

              {/* Status and metadata sidebar details */}
              {selectedContent && (
                <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm grid gap-3 text-xs text-slate-700">
                  <h3 className="text-sm font-semibold text-slate-950 mb-1">{t('draftMetadata')}</h3>

                  <div>
                    <span className="text-slate-400 dark:text-[#A6ADCC] block uppercase font-bold tracking-wider text-[9px] mb-0.5">{t('postId')}</span>
                    <span className="font-mono break-all text-slate-900">{selectedContent.id}</span>
                  </div>

                  <div>
                    <span className="text-slate-400 dark:text-[#A6ADCC] block uppercase font-bold tracking-wider text-[9px] mb-0.5">{t('draftStatus')}</span>
                    <span className="inline-flex items-center rounded-full bg-yellow-50 border border-yellow-100 px-2 py-0.5 font-medium text-yellow-800 capitalize">
                      {selectedContent.status}
                    </span>
                  </div>

                  {selectedContent.status !== 'pending_approval' &&
                    selectedContent.status !== 'scheduled' &&
                    selectedContent.status !== 'published' && (
                      <button
                        type="button"
                        onClick={handleSendForApproval}
                        disabled={sendingForApproval}
                        className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                      >
                        {sendingForApproval ? t('sending') : t('sendForApproval')}
                      </button>
                    )}

                  <div>
                    <span className="text-slate-400 dark:text-[#A6ADCC] block uppercase font-bold tracking-wider text-[9px] mb-0.5">{t('tagsMeta')}</span>
                    {selectedContent.tags && selectedContent.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selectedContent.tags.map((t) => (
                          <span key={t} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                            #{t}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">{tCommon('none')}</span>
                    )}
                  </div>

                  <div>
                    <span className="text-slate-400 dark:text-[#A6ADCC] block uppercase font-bold tracking-wider text-[9px] mb-0.5">{t('createdAt')}</span>
                    <span className="text-slate-900">{new Date(selectedContent.createdAt).toLocaleString(locale)}</span>
                  </div>
                </div>
              )}

            </div>

          </div>
        )}

      </div>
    </main>
  );
}
