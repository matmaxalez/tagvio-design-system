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
        <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] animate-pulse">{t('loading')}</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mx-auto max-w-4xl grid gap-6">
        {/* Profile Header */}
        <header className="border-b border-[#E1E5F5] dark:border-[#232A45] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#0B1020] dark:text-[#F5F7FF]">{t('pageTitle')}</h1>
          <p className="text-sm text-[#5B6180] dark:text-[#A6ADCC] mt-2">
            {t('pageDescription')}
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          {/* General Information Card */}
          <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('profileCardTitle')}</h2>
            
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                  {t('emailLabel')}
                </label>
                <input
                  type="email"
                  disabled
                  value={data?.user.email || ''}
                  className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#2A3050] bg-[#F2F4FA] dark:bg-[#1C2340] p-2.5 text-sm text-[#8A90B5] dark:text-[#A6ADCC] focus:outline-none cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                  {t('nameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#2A3050] dark:bg-[#1C2340] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                />
              </div>

              {profileSuccess && (
                <p className="text-xs text-[#16A34A] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 rounded-lg p-2.5">
                  {t('profileSuccess')}
                </p>
              )}

              {profileError && (
                <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 rounded-lg p-2.5">
                  {profileError}
                </p>
              )}

              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-sm transition-colors"
              >
                {t('saveChanges')}
              </button>
            </form>
          </div>

          {/* Change Password Card */}
          <div className="bg-white dark:bg-[#151A2B] rounded-xl border border-[#E1E5F5] dark:border-[#232A45] shadow-sm p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0B1020] dark:text-[#F5F7FF]">{t('changePassword')}</h2>
            
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                  {t('currentPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#2A3050] dark:bg-[#1C2340] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                  {t('newPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#2A3050] dark:bg-[#1C2340] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5B6180] dark:text-[#A6ADCC] mb-1.5">
                  {t('confirmPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E1E5F5] dark:border-[#2A3050] dark:bg-[#1C2340] p-2.5 text-sm text-[#0B1020] dark:text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#F1E9FE] focus:border-[#7C3AED]"
                />
              </div>

              {passwordSuccess && (
                <p className="text-xs text-[#16A34A] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-900/30 border border-[#16A34A]/20 rounded-lg p-2.5">
                  {t('passwordSuccess')}
                </p>
              )}

              {passwordError && (
                <p className="text-xs text-[#EF4444] dark:text-red-300 bg-[#FEE2E2] dark:bg-red-900/30 border border-[#EF4444]/20 rounded-lg p-2.5">
                  {passwordError}
                </p>
              )}

              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#0B1020] hover:bg-black text-white font-semibold text-sm transition-colors"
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
