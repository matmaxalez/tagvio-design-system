'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  getMe,
  getTrackedProfiles,
  addTrackedProfile,
  removeTrackedProfile,
  syncTrackedProfile,
  getCompetitorsComparison,
  downloadCompetitorsCsv,
  MeResponse,
  TrackedProfile,
} from '../../../lib/api';
import { pickActiveWorkspace } from '../../../lib/workspace';
import { useDialog } from '../../../components/DialogProvider';
import { useTranslations, useLocale } from 'next-intl';

const CHART_COLORS = ['#0d9488', '#dc2626', '#2563eb', '#d97706', '#7C3AED', '#db2777'];

export default function CompetitorsPage() {
  const router = useRouter();
  const { confirm } = useDialog();
  const t = useTranslations('Competitors');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [data, setData] = useState<MeResponse | null>(null);
  const [profiles, setProfiles] = useState<TrackedProfile[]>([]);
  const [comparisonProfiles, setComparisonProfiles] = useState<TrackedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  const [platform, setPlatform] = useState('youtube');
  const [handle, setHandle] = useState('');
  const [label, setLabel] = useState('');
  const [isOwn, setIsOwn] = useState(false);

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
        const res = await getTrackedProfiles(activeWorkspace.id);
        setProfiles(res.trackedProfiles);

        const comparison = await getCompetitorsComparison(activeWorkspace.id);
        setComparisonProfiles(comparison.profiles);
      }
    } catch {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }

  async function refreshProfiles() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    const res = await getTrackedProfiles(activeWorkspace.id);
    setProfiles(res.trackedProfiles);

    const comparison = await getCompetitorsComparison(activeWorkspace.id);
    setComparisonProfiles(comparison.profiles);
  }

  async function handleExportCsv() {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setExportingCsv(true);

    try {
      await downloadCompetitorsCsv(activeWorkspace.id);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('exportCsvError'));
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleAddProfile(e: FormEvent) {
    e.preventDefault();
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace || !handle.trim()) return;

    setGlobalError(null);
    setSaving(true);

    try {
      await addTrackedProfile(activeWorkspace.id, {
        platform,
        handle: handle.trim(),
        label: label.trim() || undefined,
        isOwn,
      });
      setSuccessMessage(t('profileAdded'));
      setHandle('');
      setLabel('');
      setIsOwn(false);
      await refreshProfiles();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('addProfileError'));
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncProfile(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;

    setGlobalError(null);
    setSyncingId(id);

    try {
      const res = await syncTrackedProfile(activeWorkspace.id, id);
      if (res.error) {
        setGlobalError(t('syncFailed', { error: res.error }));
      } else {
        setSuccessMessage(t('snapshotSynced'));
      }
      await refreshProfiles();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('syncProfileError'));
    } finally {
      setSyncingId(null);
    }
  }

  async function handleRemoveProfile(id: string) {
    const activeWorkspace = pickActiveWorkspace(data?.workspaces);
    if (!activeWorkspace) return;
    if (!(await confirm(t('removeConfirm'), { danger: true, confirmText: tCommon('delete') }))) return;

    setGlobalError(null);

    try {
      await removeTrackedProfile(activeWorkspace.id, id);
      setSuccessMessage(t('profileRemoved'));
      await refreshProfiles();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : t('removeProfileError'));
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
        <p className="mx-auto max-w-5xl text-sm text-slate-600 dark:text-[#A6ADCC]">{tCommon('loading')}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-[#070B1A] p-8">
      <div className="mx-auto grid max-w-5xl gap-6">
        <header className="border-b border-slate-200 dark:border-[#232A45] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-[#F5F7FF]">{t('title')}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#A6ADCC]">
            {t('subtitle')}
          </p>
        </header>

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

        <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('addProfileTitle')}</h2>

          <form onSubmit={handleAddProfile} className="grid gap-3 md:grid-cols-5">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            >
              <option value="youtube">YouTube</option>
              <option value="facebook">Facebook</option>
              <option value="instagram">Instagram</option>
              <option value="tiktok">TikTok</option>
            </select>

            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder={t('handlePlaceholder')}
              required
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            />

            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t('labelPlaceholder')}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] px-3 py-2 text-sm"
            />

            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-[#A6ADCC]">
              <input type="checkbox" checked={isOwn} onChange={(e) => setIsOwn(e.target.checked)} />
              {t('isOwnLabel')}
            </label>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-gradient-to-r from-[#A855F7] to-[#EC4899] px-4 py-2 text-sm font-medium text-white shadow disabled:opacity-60"
            >
              {saving ? t('saving') : t('addProfile')}
            </button>
          </form>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF] mb-4">{t('trackedTitle')}</h2>

          {profiles.length === 0 ? (
            <div className="text-center p-8 border border-dashed border-slate-200 dark:border-[#232A45] rounded-lg">
              <p className="text-sm font-medium text-slate-900 dark:text-[#F5F7FF]">{t('emptyTitle')}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-[#A6ADCC]">{t('emptyHint')}</p>
            </div>
          ) : (
            <ul className="grid gap-3">
              {profiles.map((profile) => (
                <li
                  key={profile.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-[#232A45] p-4"
                >
                  <div className="flex items-center gap-3">
                    {profile.isOwn && (
                      <span className="rounded-full bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                        {t('ownBadge')}
                      </span>
                    )}
                    <div>
                      <p className="font-semibold text-slate-950 dark:text-[#F5F7FF]">{profile.label || profile.handle}</p>
                      <p className="text-xs text-slate-500 dark:text-[#A6ADCC] capitalize">{profile.platform} · {profile.handle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-mono text-slate-700 dark:text-[#A6ADCC]">
                      {profile.snapshots[0] ? profile.snapshots[0].followers.toLocaleString(locale) : '—'}
                    </span>
                    <button
                      onClick={() => handleSyncProfile(profile.id)}
                      disabled={syncingId === profile.id}
                      className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-1 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45] disabled:opacity-60"
                    >
                      {syncingId === profile.id ? t('syncing') : t('sync')}
                    </button>
                    <button
                      onClick={() => handleRemoveProfile(profile.id)}
                      className="rounded-lg border border-red-200 dark:border-red-800 px-3 py-1 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30"
                    >
                      {tCommon('delete')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#232A45] bg-white dark:bg-[#151A2B] p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-[#F5F7FF]">{t('comparisonTitle')}</h2>
            <button
              onClick={handleExportCsv}
              disabled={exportingCsv}
              className="rounded-lg border border-slate-300 dark:border-[#2A3050] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#A6ADCC] hover:bg-slate-50 dark:hover:bg-[#232A45] disabled:opacity-60"
            >
              {exportingCsv ? t('exporting') : t('exportCsv')}
            </button>
          </div>

          {comparisonProfiles.filter((p) => p.snapshots.length >= 2).length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#A6ADCC]">
              {t('notEnoughData')}
            </p>
          ) : (
            <ComparisonChart profiles={comparisonProfiles} />
          )}
        </div>
      </div>
    </main>
  );
}

function ComparisonChart({ profiles }: { profiles: TrackedProfile[] }) {
  const t = useTranslations('Competitors');
  const width = 720;
  const height = 220;

  const series = profiles.filter((p) => p.snapshots.length >= 2);
  const allFollowers = series.flatMap((p) => p.snapshots.map((s) => s.followers));
  const min = Math.min(...allFollowers);
  const max = Math.max(...allFollowers, min + 1);
  const maxPoints = Math.max(...series.map((p) => p.snapshots.length));

  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        {series.map((profile, index) => {
          const color = CHART_COLORS[index % CHART_COLORS.length];
          const points = profile.snapshots.map((snapshot, i) => {
            const x = (i / Math.max(maxPoints - 1, 1)) * width;
            const y = height - ((snapshot.followers - min) / (max - min)) * height;
            return `${x},${y}`;
          });

          return (
            <polyline key={profile.id} points={points.join(' ')} fill="none" stroke={color} strokeWidth="2" />
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-4 mt-3 text-xs text-slate-600 dark:text-[#A6ADCC]">
        {series.map((profile, index) => (
          <div key={profile.id} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
            />
            {profile.label || profile.handle}
            {profile.isOwn && <span className="text-slate-400 dark:text-[#A6ADCC]">{t('ourLabel')}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
