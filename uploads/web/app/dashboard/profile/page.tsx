'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getMe, updateProfile, changePassword, MeResponse } from '../../../lib/api';

export default function ProfilePage() {
  const t = useTranslations('Profile');
  const router = useRouter();
  const [data, setData] = useState<MeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Profile Form State
  const [name, setName] = useState('');
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    void loadProfile();
  }, []);

  async function loadProfile() {
    try {
      setIsLoading(true);
      const res = await getMe();
      setData(res);
      setName(res.user.name);
    } catch {
      router.push('/login');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleUpdateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileSuccess(false);
    setProfileError(null);

    try {
      await updateProfile({ name });
      setProfileSuccess(true);
      
      // Reload details
      const res = await getMe();
      setData(res);
    } catch (caught) {
      setProfileError(caught instanceof Error ? caught.message : t('updateError'));
    }
  }

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordSuccess(false);
    setPasswordError(null);

    if (newPassword !== confirmPassword) {
      setPasswordError(t('passwordMismatch'));
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword });
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (caught) {
      setPasswordError(caught instanceof Error ? caught.message : t('passwordChangeError'));
    }
  }

  if (isLoading) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#5A6072] dark:text-slate-300 animate-pulse">{t('loading')}</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mx-auto max-w-4xl grid gap-6">
        {/* Profile Header */}
        <header className="border-b border-[#EAEAEF] dark:border-slate-800 pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#16181D] dark:text-slate-100">{t('pageTitle')}</h1>
          <p className="text-sm text-[#5A6072] dark:text-slate-300 mt-2">
            {t('pageDescription')}
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          {/* General Information Card */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 shadow-sm p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#16181D] dark:text-slate-100">{t('profileCardTitle')}</h2>
            
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6072] dark:text-slate-300 mb-1.5">
                  {t('emailLabel')}
                </label>
                <input
                  type="email"
                  disabled
                  value={data?.user.email || ''}
                  className="w-full rounded-lg border border-[#EAEAEF] dark:border-slate-700 bg-[#F6F6F8] dark:bg-slate-800 p-2.5 text-sm text-[#959BA8] dark:text-slate-400 focus:outline-none cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6072] dark:text-slate-300 mb-1.5">
                  {t('nameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#EAEAEF] dark:border-slate-700 dark:bg-slate-800 p-2.5 text-sm text-[#16181D] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ECEDFB] focus:border-[#3B49DF]"
                />
              </div>

              {profileSuccess && (
                <p className="text-xs text-[#15A06A] dark:text-emerald-300 bg-[#E7F5EE] dark:bg-emerald-900/30 border border-[#15A06A]/20 rounded-lg p-2.5">
                  {t('profileSuccess')}
                </p>
              )}

              {profileError && (
                <p className="text-xs text-[#E0484D] dark:text-red-300 bg-[#FCEBEB] dark:bg-red-900/30 border border-[#E0484D]/20 rounded-lg p-2.5">
                  {profileError}
                </p>
              )}

              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#3B49DF] hover:bg-[#2A36B6] text-white font-semibold text-sm transition-colors"
              >
                {t('saveChanges')}
              </button>
            </form>
          </div>

          {/* Change Password Card */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 shadow-sm p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#16181D] dark:text-slate-100">{t('changePassword')}</h2>
            
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6072] dark:text-slate-300 mb-1.5">
                  {t('currentPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#EAEAEF] dark:border-slate-700 dark:bg-slate-800 p-2.5 text-sm text-[#16181D] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ECEDFB] focus:border-[#3B49DF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6072] dark:text-slate-300 mb-1.5">
                  {t('newPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#EAEAEF] dark:border-slate-700 dark:bg-slate-800 p-2.5 text-sm text-[#16181D] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ECEDFB] focus:border-[#3B49DF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6072] dark:text-slate-300 mb-1.5">
                  {t('confirmPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#EAEAEF] dark:border-slate-700 dark:bg-slate-800 p-2.5 text-sm text-[#16181D] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ECEDFB] focus:border-[#3B49DF]"
                />
              </div>

              {passwordSuccess && (
                <p className="text-xs text-[#15A06A] dark:text-emerald-300 bg-[#E7F5EE] dark:bg-emerald-900/30 border border-[#15A06A]/20 rounded-lg p-2.5">
                  {t('passwordSuccess')}
                </p>
              )}

              {passwordError && (
                <p className="text-xs text-[#E0484D] dark:text-red-300 bg-[#FCEBEB] dark:bg-red-900/30 border border-[#E0484D]/20 rounded-lg p-2.5">
                  {passwordError}
                </p>
              )}

              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#16181D] hover:bg-black text-white font-semibold text-sm transition-colors"
              >
                {t('changePassword')}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
