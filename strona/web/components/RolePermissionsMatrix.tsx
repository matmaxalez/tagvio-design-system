'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  getRolePermissions,
  updateRolePermissions,
  resetRolePermissions,
  RolePermissionsResponse,
} from '../lib/api';

const ROLES = ['admin', 'editor', 'viewer'] as const;

export default function RolePermissionsMatrix({
  workspaceId,
  myRole,
}: {
  workspaceId: string;
  myRole: string;
}) {
  const t = useTranslations('Settings');
  const tCommon = useTranslations('Common');
  const [data, setData] = useState<RolePermissionsResponse | null>(null);
  const [draft, setDraft] = useState<Record<string, Record<string, boolean>>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyRole, setBusyRole] = useState<string | null>(null);

  const adminLocked = myRole !== 'owner';

  const load = useCallback(async () => {
    try {
      const res = await getRolePermissions(workspaceId);
      setData(res);
      setDraft(JSON.parse(JSON.stringify(res.matrix)));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('matrix.loadError'));
    }
  }, [workspaceId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !data) return <p className="text-sm text-[#EF4444]">{error}</p>;
  if (!data) return <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC]">{t('matrix.loading')}</p>;

  const groups = Array.from(new Set(data.permissions.map((p) => p.group)));

  const isDirty = (role: string) =>
    data.permissions.some((p) => draft[role]?.[p.key] !== data.matrix[role]?.[p.key]);

  async function save(role: string) {
    if (!data) return;
    setBusyRole(role);
    setError(null);
    setSuccess(null);
    try {
      const changes: Record<string, boolean> = {};
      for (const p of data.permissions) {
        if (draft[role]?.[p.key] !== data.matrix[role]?.[p.key]) {
          changes[p.key] = draft[role][p.key];
        }
      }
      const res = await updateRolePermissions(workspaceId, role, changes);
      setData(res);
      setDraft(JSON.parse(JSON.stringify(res.matrix)));
      setSuccess(t('matrix.savedRole', { role }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('matrix.saveError'));
    } finally {
      setBusyRole(null);
    }
  }

  async function reset(role: string) {
    setBusyRole(role);
    setError(null);
    setSuccess(null);
    try {
      const res = await resetRolePermissions(workspaceId, role);
      setData(res);
      setDraft(JSON.parse(JSON.stringify(res.matrix)));
      setSuccess(t('matrix.resetRole', { role }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('matrix.resetError'));
    } finally {
      setBusyRole(null);
    }
  }

  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('matrix.heading')}</h2>
        <p className="mt-1 text-sm text-[#5B6180] dark:text-[#A6ADCC]">
          {t('matrix.description')}
          {adminLocked && ` ${t('matrix.adminLockedNote')}`}
        </p>
      </div>

      {error && <p className="text-sm text-[#EF4444]">{error}</p>}
      {success && <p className="text-sm text-violet-700 dark:text-violet-300">{success}</p>}

      <div className="overflow-x-auto rounded-xl border border-[#E1E5F5] bg-white dark:border-[#232A45] dark:bg-[#151A2B]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E1E5F5] bg-[#F7F8FF] text-left text-xs uppercase tracking-wide text-[#5B6180] dark:border-[#232A45] dark:bg-[#1C2340] dark:text-[#A6ADCC]">
              <th className="px-4 py-3">{t('matrix.permissionHeader')}</th>
              {ROLES.map((r) => (
                <th key={r} className="px-4 py-3 text-center capitalize">{r}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group}>
                <tr className="border-b border-[#E1E5F5] bg-[#F7F8FF] dark:border-[#232A45] dark:bg-[#1C2340]">
                  <td colSpan={4} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC]">
                    {t.has(`matrix.groups.${group}`) ? t(`matrix.groups.${group}`) : group}
                  </td>
                </tr>
                {data.permissions
                  .filter((p) => p.group === group)
                  .map((p) => (
                    <tr key={p.key} className="border-b border-[#F3F3F7] last:border-0 dark:border-[#232A45]">
                      <td className="px-4 py-2.5">
                        <span className="text-[#0B1020] dark:text-[#F5F7FF]">{t.has(`matrix.permissions.${p.key.replace(/\./g, '_')}`) ? t(`matrix.permissions.${p.key.replace(/\./g, '_')}`) : p.key}</span>
                        <span className="ml-2 font-mono text-[10px] text-[#A0A4B8] dark:text-[#A6ADCC]">{p.key}</span>
                      </td>
                      {ROLES.map((r) => (
                        <td key={r} className="px-4 py-2.5 text-center">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[#7C3AED] disabled:opacity-40"
                            checked={draft[r]?.[p.key] ?? false}
                            disabled={(r === 'admin' && adminLocked) || busyRole !== null}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, [r]: { ...d[r], [p.key]: e.target.checked } }))
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        {ROLES.map((r) => (
          <div key={r} className="flex items-center gap-2 rounded-xl border border-[#E1E5F5] bg-white px-3 py-2 dark:border-[#232A45] dark:bg-[#151A2B]">
            <span className="text-xs font-semibold uppercase text-[#5B6180] dark:text-[#A6ADCC]">{r}</span>
            <button
              onClick={() => save(r)}
              disabled={busyRole !== null || !isDirty(r) || (r === 'admin' && adminLocked)}
              className="rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-white hover:bg-[#3340C4] disabled:opacity-40"
            >
              {busyRole === r ? t('matrix.saving') : tCommon('save')}
            </button>
            <button
              onClick={() => reset(r)}
              disabled={busyRole !== null || (r === 'admin' && adminLocked)}
              className="rounded-lg border border-[#E1E5F5] px-3 py-1 text-xs font-semibold text-[#5B6180] hover:bg-[#F7F8FF] disabled:opacity-40 dark:border-[#232A45] dark:text-[#A6ADCC] dark:hover:bg-[#232A45]"
            >
              {t('matrix.resetButton')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
