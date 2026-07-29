'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { getBillingStatus, BillingStatus } from '../lib/api';

const USAGE_KEYS = ['members', 'socialAccounts', 'storageMb', 'aiGenerations', 'scheduledPosts'] as const;

export default function BillingLimitBanner({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations('Billing');
  const [status, setStatus] = useState<BillingStatus | null>(null);

  useEffect(() => {
    getBillingStatus(workspaceId)
      .then((res) => setStatus(res.status))
      .catch(() => setStatus(null));
  }, [workspaceId]);

  if (!status) return null;

  const entries = Object.entries(status.usage) as [string, { used: number; limit: number }][];
  const atLimit = entries.find(([, v]) => v.limit > 0 && v.used >= v.limit);
  const nearLimit = entries.find(([, v]) => v.limit > 0 && v.used / v.limit >= 0.8 && v.used < v.limit);
  const breach = atLimit || nearLimit;

  if (!breach) return null;

  const [key, value] = breach;
  const isAtLimit = Boolean(atLimit);
  const label = (USAGE_KEYS as readonly string[]).includes(key) ? t(`usage.${key}`) : key;

  return (
    <div
      className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm ${
        isAtLimit ? 'bg-[#FEE2E2] text-[#B23A3E] dark:bg-red-900/30 dark:text-red-300' : 'bg-[#FFF6E5] text-[#946200] dark:bg-amber-900/30 dark:text-amber-300'
      }`}
    >
      <span>
        {isAtLimit
          ? t('atLimit', { label, used: String(value.used), limit: String(value.limit) })
          : t('nearLimit', { label, used: String(value.used), limit: String(value.limit) })}
      </span>
      <Link
        href="/dashboard/settings?tab=billing"
        className="shrink-0 font-semibold underline underline-offset-2"
      >
        {t('managePlan')}
      </Link>
    </div>
  );
}
