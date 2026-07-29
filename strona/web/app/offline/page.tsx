'use client';

import { useTranslations } from 'next-intl';

export default function OfflinePage() {
  const t = useTranslations('Shared');

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FF] px-6">
      <div className="text-center max-w-sm">
        <div className="w-14 h-14 rounded-2xl bg-[#F1E9FE] text-[#7C3AED] grid place-items-center mx-auto mb-5">
          <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path d="M1 9a16 16 0 0 1 22 0M5 13a10 10 0 0 1 14 0M9 17a4 4 0 0 1 6 0" />
            <path d="M12 21h.01" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-[#0B1020]">{t('offline.title')}</h1>
        <p className="text-sm text-[#5B6180] mt-2">
          {t('offline.message')}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-[#7C3AED] text-white text-sm font-semibold"
        >
          {t('offline.retry')}
        </button>
      </div>
    </div>
  );
}
