'use client';

import { useRouter } from 'next/navigation';
import { ChangeEvent, useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  isAuthError,
  createPostFromMedia,
  deleteMedia,
  getMe,
  getMedia,
  fetchExternalMedia,
  generateAiImage,
  generateMediaAltText,
  MediaAsset,
  MeResponse,
} from '../../../lib/api';
import { uploadFileChunked } from '../../../lib/upload';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { SUPPORTED_MEDIA_ACCEPT } from '../../../lib/media';
import CanvaButton from '../../../components/CanvaButton';
import { useDialog } from '../../../components/DialogProvider';

export default function MediaLibraryPage() {
  const router = useRouter();
  const t = useTranslations('Media');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const { confirm } = useDialog();
  const [data, setData] = useState<MeResponse | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [creatingPostId, setCreatingPostId] = useState<string | null>(null);
  const [aiImagePrompt, setAiImagePrompt] = useState('');
  const [aiImageSize, setAiImageSize] = useState<'1024x1024' | '1024x1792' | '1792x1024'>('1024x1024');
  const [generatingImage, setGeneratingImage] = useState(false);
  const [generatingAltText, setGeneratingAltText] = useState(false);
  // Asset ids whose preview <img> failed to load (broken/expired signed URL,
  // missing thumbnail). Rendered as an inline SVG placeholder instead of a
  // broken-image glyph. Cleared on reload so a refreshed signed URL retries.
  const [failedThumbs, setFailedThumbs] = useState<Set<string>>(new Set());

  function markThumbFailed(id: string) {
    setFailedThumbs((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }

  useEffect(() => {
    // Debounce filter/search changes and ignore out-of-order responses: without this,
    // fast typing fires overlapping requests and a slower earlier response can land last,
    // rendering results that don't match the current query.
    let ignore = false;
    const timer = setTimeout(() => {
      void loadData(() => ignore);
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [filterType, searchQuery]);

  // Some videos land without a thumbnail (lazy S3 worker / ffmpeg still running).
  // While any are pending, quietly re-fetch the list a few times so the preview
  // appears on its own. Capped so it never polls forever if generation failed.
  const hasPendingThumb = mediaItems.some((m) => m.type !== 'image' && !m.thumbnailUrl);
  useEffect(() => {
    if (!hasPendingThumb) return;
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    let cancelled = false;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      try {
        const typeParam = filterType === 'all' ? undefined : filterType;
        const searchParam = searchQuery.trim() === '' ? undefined : searchQuery;
        const res = await getMedia(activeWorkspace.id, typeParam, searchParam);
        if (!cancelled) setMediaItems(res.media);
      } catch {
        // transient — keep the existing list, try again next tick
      }
      if (attempts >= 6) clearInterval(timer); // ~24s ceiling
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPendingThumb]);

  async function loadData(isStale: () => boolean = () => false) {
    try {
      setLoading(true);
      const meData = await getMe();
      if (isStale()) return;
      setData(meData);

      const activeWorkspace = pickActiveWorkspace(meData.workspaces);
      if (activeWorkspace) {
        const typeParam = filterType === 'all' ? undefined : filterType;
        const searchParam = searchQuery.trim() === '' ? undefined : searchQuery;
        const res = await getMedia(activeWorkspace.id, typeParam, searchParam);
        if (isStale()) return;
        setMediaItems(res.media);
        setFailedThumbs(new Set()); // fresh signed URLs → let previews retry
      }
    } catch (err) {
      // Only a genuine 401 means the session is gone; transient errors shouldn't log out.
      if (isAuthError(err)) {
        router.push('/login');
      } else if (!isStale()) {
        setGlobalError(t('loadError'));
      }
    } finally {
      if (!isStale()) setLoading(false);
    }
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!file || !activeWorkspace) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setUploading(true);
    setUploadPct(0);

    try {
      const asset = await uploadFileChunked(activeWorkspace.id, file, { onProgress: setUploadPct });
      // A video's thumbnail may still be generating (lazy S3 worker / ffmpeg on a
      // large clip). Tell the user it'll show up shortly; the grid polls for it.
      const thumbPending = asset.type !== 'image' && !asset.thumbnailUrl;
      setSuccessMessage(
        t('uploadSuccess', { name: file.name }) + (thumbPending ? ' ' + t('thumbnailPending') : ''),
      );
      // Reload list
      const typeParam = filterType === 'all' ? undefined : filterType;
      const searchParam = searchQuery.trim() === '' ? undefined : searchQuery;
      const res = await getMedia(activeWorkspace.id, typeParam, searchParam);
      setMediaItems(res.media);
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('uploadFailed'));
    } finally {
      setUploading(false);
      setUploadPct(0);
      // Reset input value
      event.target.value = '';
    }
  }

  async function handleGenerateAltText(assetId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setGeneratingAltText(true);
    try {
      const res = await generateMediaAltText(activeWorkspace.id, assetId);
      setMediaItems((prev) => prev.map((item) => (item.id === assetId ? { ...item, altText: res.altText } : item)));
      setSelectedAsset((prev) => (prev && prev.id === assetId ? { ...prev, altText: res.altText } : prev));
    } catch (err) {
      setGlobalError(t('altTextError'));
    } finally {
      setGeneratingAltText(false);
    }
  }

  async function handleDelete(assetId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setDeletingId(assetId);

    try {
      if (await confirm(t('deleteConfirm'), { danger: true, confirmText: tCommon('delete') })) {
        await deleteMedia(activeWorkspace.id, assetId);
        setSuccessMessage(t('deleteSuccess'));
        
        // Reload list
        const typeParam = filterType === 'all' ? undefined : filterType;
        const searchParam = searchQuery.trim() === '' ? undefined : searchQuery;
        const res = await getMedia(activeWorkspace.id, typeParam, searchParam);
        setMediaItems(res.media);

        if (selectedAsset?.id === assetId) {
          setSelectedAsset(null);
        }
      }
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('deleteFailed'));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCreatePost(assetId: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setCreatingPostId(assetId);

    try {
      const res = await createPostFromMedia(activeWorkspace.id, assetId);
      setSuccessMessage(t('createPostSuccess', { id: res.content.id }));
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('createPostFailed'));
    } finally {
      setCreatingPostId(null);
    }
  }

  async function handleGenerateAiImage() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !aiImagePrompt.trim()) return;

    setGlobalError(null);
    setSuccessMessage(null);
    setGeneratingImage(true);

    try {
      await generateAiImage(activeWorkspace.id, {
        prompt: aiImagePrompt,
        size: aiImageSize,
      });
      setSuccessMessage(t('aiImageSuccess'));
      setAiImagePrompt('');
      const typeParam = filterType === 'all' ? undefined : filterType;
      const searchParam = searchQuery.trim() === '' ? undefined : searchQuery;
      const res = await getMedia(activeWorkspace.id, typeParam, searchParam);
      setMediaItems(res.media);
    } catch (caught) {
      setGlobalError(caught instanceof Error ? caught.message : t('aiImageFailed'));
    } finally {
      setGeneratingImage(false);
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  const activeWorkspace = pickActiveWorkspace(data?.workspaces);
  const canUpload = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'admin' || activeWorkspace?.role === 'editor';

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

          {canUpload && (
            <div className="flex items-center gap-3">
              <CanvaButton
                disabled={uploading}
                onDesignFinished={async (url, filename) => {
                  const activeWorkspace = pickActiveWorkspace(data?.workspaces);
                  if (!activeWorkspace) return;
                  setGlobalError(null);
                  setSuccessMessage(null);
                  setUploading(true);
                  try {
                    await fetchExternalMedia(activeWorkspace.id, url, filename);
                    setSuccessMessage(t('canvaSuccess'));
                    // Reload list
                    const typeParam = filterType === 'all' ? undefined : filterType;
                    const searchParam = searchQuery.trim() === '' ? undefined : searchQuery;
                    const res = await getMedia(activeWorkspace.id, typeParam, searchParam);
                    setMediaItems(res.media);
                  } catch (caught) {
                    setGlobalError(caught instanceof Error ? caught.message : t('canvaFailed'));
                  } finally {
                    setUploading(false);
                  }
                }}
              />
              <label className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow hover:brightness-105 cursor-pointer text-center inline-block">
                {uploading ? t('uploading', { pct: Math.round(uploadPct * 100) }) : t('uploadMedia')}
                <input
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                  type="file"
                  accept={SUPPORTED_MEDIA_ACCEPT}
                />
              </label>
            </div>
          )}
        </header>

        {uploading && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#2A3050]">
            <div
              className="h-full rounded-full bg-violet-600 transition-all"
              style={{ width: `${Math.round(uploadPct * 100)}%` }}
            />
          </div>
        )}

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

        {canUpload && (
          <section className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-4 shadow-sm">
            <div className="grid gap-3 lg:grid-cols-[1fr_160px_auto] lg:items-end">
              <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC]">
                {t('aiPromptLabel')}
                <textarea
                  className="min-h-[82px] rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] px-3 py-2 text-sm font-normal text-slate-900 dark:text-[#F5F7FF]"
                  value={aiImagePrompt}
                  onChange={(event) => setAiImagePrompt(event.target.value)}
                  placeholder={t('aiPromptPlaceholder')}
                />
              </label>

              <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A6ADCC]">
                {t('sizeLabel')}
                <select
                  className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
                  value={aiImageSize}
                  onChange={(event) => setAiImageSize(event.target.value as typeof aiImageSize)}
                >
                  <option value="1024x1024">{t('sizeSquare')}</option>
                  <option value="1024x1792">{t('sizePortrait')}</option>
                  <option value="1792x1024">{t('sizeLandscape')}</option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleGenerateAiImage}
                disabled={generatingImage || !aiImagePrompt.trim()}
                className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {generatingImage ? t('generating') : t('generateImage')}
              </button>
            </div>
          </section>
        )}

        {/* Filters and Search */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white dark:bg-[#151A2B] border border-slate-200 dark:border-[#232A45] p-4 rounded-lg shadow-sm">
          <div className="flex gap-2">
            {['all', 'image', 'video'].map((type) => (
              <button
                key={type}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                  filterType === type
                    ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white border-slate-950'
                    : 'bg-slate-50 dark:bg-[#1C2340] text-slate-700 dark:text-[#A6ADCC] border-slate-200 dark:border-[#2A3050] hover:bg-slate-100 dark:hover:bg-[#2A3050]'
                }`}
                onClick={() => setFilterType(type)}
                type="button"
              >
                {t(type === 'all' ? 'filterAll' : type === 'image' ? 'filterImage' : 'filterVideo')}
              </button>
            ))}
          </div>

          <input
            className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-1.5 text-sm max-w-xs w-full"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t('searchPlaceholder')}
            type="text"
            value={searchQuery}
          />
        </section>

        {/* Main Grid */}
        <div className="grid gap-6 md:grid-cols-3">
          
          {/* Media Grid */}
          <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm md:col-span-2">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('filesHeading')}</h2>

            {loading ? (
              <p className="text-sm text-slate-500 dark:text-[#A6ADCC]">{t('loadingFiles')}</p>
            ) : mediaItems.length === 0 ? (
              <div className="text-center p-8 border border-dashed border-slate-200 dark:border-[#232A45] rounded-lg">
                <p className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{t('emptyTitle')}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">
                  {t('emptyDescription')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {mediaItems.map((item) => (
                  <div key={item.id} className="group relative rounded-xl border border-slate-200 dark:border-[#232A45] bg-slate-50 dark:bg-[#1C2340] p-2 flex flex-col hover:shadow-md transition-shadow">

                    {/* Media Preview Box */}
                    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-200 dark:bg-[#2A3050] flex items-center justify-center">
                      {item.type === 'image' && !failedThumbs.has(item.id) ? (
                        <img
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          src={item.fileUrl}
                          alt={item.originalFilename}
                          onError={() => markThumbFailed(item.id)}
                        />
                      ) : item.type !== 'image' && item.thumbnailUrl && !failedThumbs.has(item.id) ? (
                        <>
                          <img
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                            src={item.thumbnailUrl}
                            alt={item.originalFilename}
                            onError={() => markThumbFailed(item.id)}
                          />
                          {/* Play badge so a video thumbnail reads as a video, not an image */}
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899]/60 backdrop-blur-sm">
                              <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            </span>
                          </span>
                        </>
                      ) : item.type !== 'image' && !item.thumbnailUrl && !failedThumbs.has(item.id) ? (
                        // Video whose thumbnail hasn't been generated yet (lazy S3
                        // worker, or ffmpeg still running for a large clip). Tell the
                        // user it's coming rather than showing a dead placeholder.
                        <div className="flex flex-col items-center justify-center gap-2 p-3 text-slate-500 dark:text-[#A6ADCC]">
                          <svg className="h-6 w-6 animate-spin text-slate-400" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          <span className="text-[10px] text-center leading-tight">{t('generatingPreview')}</span>
                          <span className="text-[9px] font-mono break-all text-center text-slate-400">{item.originalFilename}</span>
                        </div>
                      ) : (
                        // Fallback placeholder: an image whose preview failed to load
                        // (broken/expired signed URL) shows a picture glyph; a video
                        // whose thumbnail failed to load shows the film glyph.
                        <div className="flex flex-col items-center justify-center p-3 text-slate-500 dark:text-[#A6ADCC]">
                          {item.type === 'image' ? (
                            <svg className="h-10 w-10 text-slate-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          ) : (
                            <svg className="h-10 w-10 text-slate-400 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          )}
                          <span className="text-[10px] font-mono break-all text-center">{item.originalFilename}</span>
                        </div>
                      )}
                      
                      <span className="absolute top-2 right-2 rounded bg-gradient-to-r from-[#A855F7] to-[#EC4899]/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm uppercase">
                        {item.type}
                      </span>
                    </div>

                    {/* Metadata */}
                    <div className="mt-2 flex-grow flex flex-col gap-1">
                      <p className="text-xs font-semibold text-slate-950 dark:text-[#F5F7FF] truncate" title={item.originalFilename}>
                        {item.originalFilename}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-[#A6ADCC]">
                        {formatBytes(item.size)}
                      </p>
                    </div>

                    {/* Actions bar */}
                    <div className="mt-3 flex gap-1 border-t border-slate-100 dark:border-[#232A45] pt-2">
                      <button
                        className="flex-1 rounded bg-slate-100 dark:bg-[#1C2340] hover:bg-slate-200 dark:hover:bg-[#2A3050] px-2 py-1 text-[10px] font-medium text-slate-700 dark:text-[#A6ADCC]"
                        onClick={() => setSelectedAsset(item)}
                        type="button"
                      >
                        {t('detailsButton')}
                      </button>
                      <button
                        className="flex-1 rounded bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:brightness-105 px-2 py-1 text-[10px] font-medium text-white disabled:opacity-60"
                        disabled={creatingPostId === item.id}
                        onClick={() => handleCreatePost(item.id)}
                        type="button"
                      >
                        {creatingPostId === item.id ? '...' : t('createPost')}
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Details Sidebar */}
          <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('detailsHeading')}</h2>
            {selectedAsset ? (
              <div className="grid gap-4 text-sm text-slate-700 dark:text-[#A6ADCC]">
                <div className="aspect-video w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-[#1C2340] border border-slate-200 dark:border-[#232A45] flex items-center justify-center">
                  {selectedAsset.type === 'image' ? (
                    <img className="max-h-full max-w-full object-contain" src={selectedAsset.fileUrl} alt={selectedAsset.originalFilename} />
                  ) : (
                    <video className="max-h-full max-w-full" controls preload="metadata" src={selectedAsset.fileUrl} />
                  )}
                </div>

                <div className="grid gap-2 border-t border-slate-100 dark:border-[#232A45] pt-3">
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('fieldFileName')}</span>
                    <span className="text-slate-900 dark:text-[#F5F7FF] font-semibold break-all">{selectedAsset.originalFilename}</span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('fieldType')}</span>
                    <span className="text-slate-900 dark:text-[#F5F7FF] font-medium uppercase text-xs">{selectedAsset.type}</span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('fieldMimeType')}</span>
                    <span className="text-slate-900 font-mono text-xs">{selectedAsset.mimeType}</span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('fieldFileSize')}</span>
                    <span className="text-slate-900">{formatBytes(selectedAsset.size)}</span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider">{t('fieldUploadedAt')}</span>
                    <span className="text-slate-900">
                      {new Date(selectedAsset.createdAt).toLocaleString(locale)}
                    </span>
                  </div>
                </div>

                {selectedAsset.type === 'image' && (
                  <div className="border-t border-slate-100 pt-3">
                    <span className="text-xs font-medium text-slate-400 block uppercase tracking-wider mb-1">{t('fieldAltText')}</span>
                    {selectedAsset.altText ? (
                      <p className="text-slate-900 text-sm">{selectedAsset.altText}</p>
                    ) : (
                      <p className="text-slate-400 text-sm italic">{t('noAltText')}</p>
                    )}
                    <button
                      className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      disabled={generatingAltText}
                      onClick={() => handleGenerateAltText(selectedAsset.id)}
                      type="button"
                    >
                      {generatingAltText ? t('generatingAlt') : t('generateAlt')}
                    </button>
                  </div>
                )}

                <div className="border-t border-slate-100 pt-3">
                  <button
                    className="w-full rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    disabled={deletingId === selectedAsset.id}
                    onClick={() => handleDelete(selectedAsset.id)}
                    type="button"
                  >
                    {deletingId === selectedAsset.id ? t('deleting') : t('deleteMediaFile')}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500 italic">{t('detailsEmpty')}</p>
            )}
          </div>

        </div>
      </div>
    </main>
  );
}
