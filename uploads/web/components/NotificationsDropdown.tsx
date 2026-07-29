'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { AppNotification, getNotifications, markAllNotificationsRead, markNotificationRead, deleteNotification, clearReadNotifications } from '../lib/api';

type NotificationsDropdownProps = {
  workspaceId: string;
};

export default function NotificationsDropdown({ workspaceId }: NotificationsDropdownProps) {
  const t = useTranslations('Notifications');
  const tCommon = useTranslations('Common');
  const locale = useLocale();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (workspaceId) {
      void fetchNotifications();
    }
  }, [workspaceId]);

  // Refresh notifications every 60 seconds
  useEffect(() => {
    if (!workspaceId) return;
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 60000);
    return () => clearInterval(interval);
  }, [workspaceId]);

  // Handle click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function fetchNotifications() {
    try {
      const res = await getNotifications(workspaceId);
      // Sort: unread first, then newest first
      const sorted = [...res.notifications].sort((a, b) => {
        if (a.read !== b.read) {
          return a.read ? 1 : -1;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      setNotifications(sorted);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead(workspaceId);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  }

  async function handleMarkOneRead(id: string) {
    try {
      await markNotificationRead(workspaceId, id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  }

  async function handleDeleteOne(id: string) {
    try {
      await deleteNotification(workspaceId, id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  }

  async function handleClearRead() {
    try {
      await clearReadNotifications(workspaceId);
      setNotifications((prev) => prev.filter((n) => !n.read));
    } catch (error) {
      console.error('Failed to clear read notifications:', error);
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const readCount = notifications.filter((n) => n.read).length;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-9 h-9 rounded-full bg-[#F6F6F8] dark:bg-slate-800 hover:bg-[#EAEAEF] dark:hover:bg-slate-700 flex items-center justify-center transition-colors relative focus:outline-none focus:ring-2 focus:ring-[#3B49DF]"
        aria-label={t('title')}
      >
        <svg
          className="w-[19px] h-[19px] text-[#5A6072] dark:text-slate-300"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute top-[2px] right-[2px] min-w-[16px] h-[16px] px-1 bg-[#E0484D] text-white font-['Space_Grotesk'] font-bold text-[9px] rounded-full flex items-center justify-center border-2 border-white animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Popover Card */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[340px] bg-white dark:bg-slate-900 rounded-xl border border-[#EAEAEF] dark:border-slate-800 shadow-[0_12px_24px_-4px_rgba(0,0,0,0.08)] z-50 flex flex-col overflow-hidden max-h-[460px]">
          {/* Header */}
          <div className="p-4 border-b border-[#EAEAEF] dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
            <span className="font-semibold text-[13.5px] text-[#16181D] dark:text-slate-100">{t('title')}</span>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-medium text-[#2A36B6] dark:text-[#A5ADFF] hover:text-[#3B49DF] dark:hover:text-[#7C86FF] hover:underline transition-colors"
                >
                  {t('markAllRead')}
                </button>
              )}
              {readCount > 0 && (
                <button
                  onClick={handleClearRead}
                  className="text-[11px] font-medium text-[#959BA8] dark:text-slate-400 hover:text-[#5A6072] dark:hover:text-slate-300 hover:underline transition-colors"
                >
                  {t('clearRead')}
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#EAEAEF] dark:divide-slate-800 max-h-[350px]">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-[#959BA8] dark:text-slate-400 flex flex-col items-center gap-2">
                <svg
                  className="w-8 h-8 text-[#D8DBE6] dark:text-slate-600"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M22 12h-6l-3 9L9 3l-3 9H2" />
                </svg>
                <span className="text-[12px]">{t('empty')}</span>
              </div>
            ) : (
              notifications.map((notification) => {
                let badgeClass = 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-900/40';
                let icon = (
                  <svg className="w-[14px] h-[14px]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                );

                if (notification.type === 'warning') {
                  badgeClass = 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-900/40';
                  icon = (
                    <svg className="w-[14px] h-[14px]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                  );
                } else if (notification.type === 'error') {
                  badgeClass = 'bg-red-50 text-red-700 border-red-100 dark:bg-red-900/30 dark:text-red-300 dark:border-red-900/40';
                  icon = (
                    <svg className="w-[14px] h-[14px]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                  );
                }

                return (
                  <div
                    key={notification.id}
                    className={`p-[13px_16px] flex gap-3 transition-colors text-left relative group ${
                      notification.read ? 'opacity-70 bg-white dark:bg-slate-900' : 'bg-slate-50/30 dark:bg-slate-800/30'
                    }`}
                  >
                    {/* Icon Badge */}
                    <div className={`w-[26px] h-[26px] rounded-full border flex items-center justify-center flex-none ${badgeClass}`}>
                      {icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-[12.5px] leading-tight text-[#16181D] dark:text-slate-100 truncate ${!notification.read && 'font-semibold'}`}>
                          {notification.title}
                        </span>
                        <div className="flex items-center gap-1 flex-none">
                          {!notification.read && (
                            <button
                              onClick={() => void handleMarkOneRead(notification.id)}
                              className="text-[10px] font-medium text-[#2A36B6] dark:text-[#A5ADFF] hover:text-[#3B49DF] dark:hover:text-[#7C86FF] hover:underline"
                            >
                              {t('markRead')}
                            </button>
                          )}
                          <button
                            onClick={() => void handleDeleteOne(notification.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-[#D8DBE6] dark:text-slate-600 hover:text-[#E0484D] p-0.5"
                            title={tCommon('delete')}
                          >
                            <svg className="w-[11px] h-[11px]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                              <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      <p className="text-[11.5px] text-[#5A6072] dark:text-slate-300 mt-1 leading-snug break-words">
                        {notification.message}
                      </p>
                      <span className="text-[9.5px] text-[#959BA8] dark:text-slate-400 mt-[6px] block">
                        {new Date(notification.createdAt).toLocaleDateString(locale, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
