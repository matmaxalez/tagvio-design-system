'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { savePushSubscription, removePushSubscription } from '@/lib/api';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export default function PushNotificationToggle({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations('Notifications');
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    setSupported(true);

    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => setSubscribed(!!subscription))
      .catch(() => undefined);
  }, []);

  const vapidPublicKey = process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;

  async function handleEnable() {
    if (!vapidPublicKey) {
      setError(t('push.notConfigured'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setError(t('push.permissionDenied'));
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const json = subscription.toJSON();
      await savePushSubscription(workspaceId, {
        endpoint: json.endpoint!,
        keys: { p256dh: json.keys!.p256dh, auth: json.keys!.auth },
      });

      setSubscribed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('push.enableFailed'));
    } finally {
      setLoading(false);
    }
  }

  async function handleDisable() {
    setLoading(true);
    setError(null);

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await removePushSubscription(workspaceId, subscription.endpoint);
        await subscription.unsubscribe();
      }
      setSubscribed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('push.disableFailed'));
    } finally {
      setLoading(false);
    }
  }

  if (!supported) return null;

  return (
    <div className="mt-6 border-t border-[#E1E5F5] dark:border-[#232A45] pt-5">
      <h3 className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF] mb-1">{t('push.title')}</h3>
      <p className="text-xs text-[#5B6180] dark:text-[#A6ADCC] mb-4">
        {t('push.description')}
      </p>

      <div className="flex items-center justify-between p-4 rounded-lg border border-[#E1E5F5] dark:border-[#232A45] bg-[#F7F8FF] dark:bg-[#1C2340]">
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${subscribed ? 'bg-green-500' : 'bg-gray-300'}`} />
          <p className="text-sm font-semibold text-[#0B1020] dark:text-[#F5F7FF]">
            {subscribed ? t('push.enabled') : t('push.disabled')}
          </p>
        </div>

        <button
          disabled={loading}
          onClick={subscribed ? handleDisable : handleEnable}
          className="px-3 py-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold text-xs transition-colors disabled:opacity-60"
        >
          {subscribed ? t('push.disable') : t('push.enable')}
        </button>
      </div>

      {error && (
        <p className="text-xs text-[#EF4444] bg-[#FEE2E2] border border-[#EF4444]/20 rounded-lg p-2.5 mt-3">
          {error}
        </p>
      )}
    </div>
  );
}
