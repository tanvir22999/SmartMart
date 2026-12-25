'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { NotificationItem, notificationsApi } from '../../lib/auth-seller';

interface NotificationsPanelProps {
  locale: Locale;
  messages: {
    common: Record<string, string>;
  };
}

export function NotificationsPanel({
  locale,
  messages,
}: NotificationsPanelProps) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await notificationsApi.list();
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  }, [messages.common.required]);

  useEffect(() => {
    let active = true;
    notificationsApi
      .list()
      .then((list) => {
        if (!active) return;
        setItems(Array.isArray(list) ? list : []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : messages.common.required);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [messages.common.required]);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, isRead: true } : n)),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    }
  };

  if (loading) {
    return <p>{messages.common.loading}</p>;
  }

  return (
    <div className="border p-4 space-y-3 max-w-lg">
      <h3>{locale === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}</h3>
      {error && <p role="alert">{error}</p>}
      {items.length === 0 ? (
        <p>
          {locale === 'bn'
            ? 'কোনো নতুন নোটিফিকেশন নেই।'
            : 'No notifications yet.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const isRead = Boolean(item.read ?? item.isRead);
            return (
              <li
                key={item.id}
                className={`border p-2 flex items-start justify-between gap-2 ${
                  isRead ? 'opacity-70' : ''
                }`}
              >
                <div>
                  {item.title && <strong>{item.title}</strong>}
                  <p>{item.message}</p>
                </div>
                {!isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.id)}
                  >
                    {locale === 'bn' ? 'পঠিত' : 'Mark read'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" onClick={loadNotifications}>
        {locale === 'bn' ? 'রিফ্রেশ করুন' : 'Refresh'}
      </button>
    </div>
  );
}
