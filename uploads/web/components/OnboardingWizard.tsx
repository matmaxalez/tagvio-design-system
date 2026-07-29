'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

type Step = 'welcome' | 'social' | 'team' | 'done';

const STEPS: Step[] = ['welcome', 'social', 'team', 'done'];

type Props = {
  workspaceId: string;
  workspaceName: string;
  hasSocialAccounts: boolean;
};

export default function OnboardingWizard({ workspaceId, workspaceName, hasSocialAccounts }: Props) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<Step>('welcome');

  const storageKey = `splot_onboarding_done_${workspaceId}`;

  useEffect(() => {
    const done = localStorage.getItem(storageKey);
    if (!done && !hasSocialAccounts) {
      setVisible(true);
    }
  }, [storageKey, hasSocialAccounts]);

  function dismiss() {
    localStorage.setItem(storageKey, '1');
    setVisible(false);
  }

  function next() {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) {
      setStep(STEPS[idx + 1]);
    }
  }

  function skip() {
    dismiss();
  }

  if (!visible) return null;

  const stepIndex = STEPS.indexOf(step);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px]">
      <div className="relative w-full h-screen sm:h-auto max-w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-none sm:rounded-2xl shadow-2xl overflow-y-auto sm:overflow-hidden">
        {/* Progress bar */}
        <div className="h-1 bg-[#EAEAEF] dark:bg-slate-800">
          <div
            className="h-1 bg-[#3B49DF] transition-all duration-500"
            style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-8">
          {/* Step indicator */}
          <div className="flex items-center gap-1.5 mb-6">
            {STEPS.map((s, i) => (
              <div
                key={s}
                className={`h-1.5 rounded-full flex-1 transition-colors ${
                  i <= stepIndex ? 'bg-[#3B49DF]' : 'bg-[#EAEAEF] dark:bg-slate-800'
                }`}
              />
            ))}
          </div>

          {step === 'welcome' && (
            <StepWelcome workspaceName={workspaceName} onNext={next} onSkip={skip} />
          )}
          {step === 'social' && (
            <StepSocial onNext={next} onSkip={skip} />
          )}
          {step === 'team' && (
            <StepTeam onNext={next} onSkip={skip} />
          )}
          {step === 'done' && (
            <StepDone onDismiss={dismiss} />
          )}
        </div>
      </div>
    </div>
  );
}

function StepWelcome({ workspaceName, onNext, onSkip }: { workspaceName: string; onNext: () => void; onSkip: () => void }) {
  const t = useTranslations('Onboarding');
  return (
    <>
      <div className="w-12 h-12 rounded-xl bg-[#EEF0FD] dark:bg-slate-800 flex items-center justify-center mb-4">
        <svg className="w-6 h-6 text-[#3B49DF] dark:text-[#7C86FF]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </div>
      <h2 className="text-[20px] font-bold text-[#16181D] dark:text-slate-100 mb-2">{t('welcome.title')}</h2>
      <p className="text-[13.5px] text-[#5A6072] dark:text-slate-300 mb-2">
        {t.rich('welcome.body', {
          workspace: workspaceName,
          strong: (chunks) => <span className="font-semibold text-[#16181D] dark:text-slate-100">{chunks}</span>,
        })}
      </p>
      <p className="text-[12px] text-[#959BA8] dark:text-slate-400 mb-8">{t('welcome.duration')}</p>
      <div className="flex gap-3">
        <button onClick={onNext} className="flex-1 rounded-lg bg-[#3B49DF] hover:bg-[#2A36B6] text-white text-[13px] font-semibold py-2.5 transition-colors">
          {t('welcome.start')} →
        </button>
        <button onClick={onSkip} className="text-[12px] text-[#959BA8] dark:text-slate-400 hover:text-[#5A6072] dark:hover:text-slate-300 px-3">
          {t('skip')}
        </button>
      </div>
    </>
  );
}

function StepSocial({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const t = useTranslations('Onboarding');
  return (
    <>
      <div className="w-12 h-12 rounded-xl bg-[#FFF3E0] dark:bg-amber-900/30 flex items-center justify-center mb-4">
        <svg className="w-6 h-6 text-orange-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
      <h2 className="text-[20px] font-bold text-[#16181D] dark:text-slate-100 mb-2">{t('social.title')}</h2>
      <p className="text-[13.5px] text-[#5A6072] dark:text-slate-300 mb-6">
        {t('social.body')}
      </p>
      <div className="rounded-xl border border-[#EAEAEF] dark:border-slate-800 bg-[#F6F6F8] dark:bg-slate-800 p-4 mb-6 flex items-center gap-3">
        <svg className="w-5 h-5 text-[#3B49DF] dark:text-[#7C86FF] flex-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span className="text-[12.5px] text-[#5A6072] dark:text-slate-300">
          {t.rich('social.hint', {
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </span>
      </div>
      <div className="flex gap-3">
        <Link
          href="/dashboard/social-accounts"
          className="flex-1 rounded-lg bg-[#3B49DF] hover:bg-[#2A36B6] text-white text-[13px] font-semibold py-2.5 transition-colors text-center"
          onClick={onNext}
        >
          {t('social.connect')} →
        </Link>
        <button onClick={onNext} className="text-[12px] text-[#959BA8] dark:text-slate-400 hover:text-[#5A6072] dark:hover:text-slate-300 px-3">
          {t('later')}
        </button>
      </div>
    </>
  );
}

function StepTeam({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const t = useTranslations('Onboarding');
  return (
    <>
      <div className="w-12 h-12 rounded-xl bg-[#E8F5E9] dark:bg-emerald-900/30 flex items-center justify-center mb-4">
        <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" />
        </svg>
      </div>
      <h2 className="text-[20px] font-bold text-[#16181D] dark:text-slate-100 mb-2">{t('team.title')}</h2>
      <p className="text-[13.5px] text-[#5A6072] dark:text-slate-300 mb-6">
        {t('team.body')}
      </p>
      <div className="flex gap-3">
        <Link
          href="/dashboard/settings"
          className="flex-1 rounded-lg bg-[#3B49DF] hover:bg-[#2A36B6] text-white text-[13px] font-semibold py-2.5 transition-colors text-center"
          onClick={onNext}
        >
          {t('team.invite')} →
        </Link>
        <button onClick={onNext} className="text-[12px] text-[#959BA8] dark:text-slate-400 hover:text-[#5A6072] dark:hover:text-slate-300 px-3">
          {t('skip')}
        </button>
      </div>
    </>
  );
}

function StepDone({ onDismiss }: { onDismiss: () => void }) {
  const t = useTranslations('Onboarding');
  const tCommon = useTranslations('Common');
  return (
    <>
      <div className="w-12 h-12 rounded-xl bg-[#E8F5E9] dark:bg-emerald-900/30 flex items-center justify-center mb-4">
        <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
      <h2 className="text-[20px] font-bold text-[#16181D] dark:text-slate-100 mb-2">{t('done.title')} 🎉</h2>
      <p className="text-[13.5px] text-[#5A6072] dark:text-slate-300 mb-8">
        {t('done.body')}
      </p>
      <div className="flex gap-3">
        <Link
          href="/dashboard/content/compose"
          className="flex-1 rounded-lg bg-[#3B49DF] hover:bg-[#2A36B6] text-white text-[13px] font-semibold py-2.5 transition-colors text-center"
          onClick={onDismiss}
        >
          {t('done.createPost')} →
        </Link>
        <button onClick={onDismiss} className="text-[12px] text-[#959BA8] dark:text-slate-400 hover:text-[#5A6072] dark:hover:text-slate-300 px-3">
          {tCommon('close')}
        </button>
      </div>
    </>
  );
}
