import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { EmptyState, ErrorState, Skeleton } from '@/components/common/States';
import { notificationService } from '@/services/notificationService';
import { extractApiError } from '@/services/api';
import { NotificationItem } from '@/types';
import { formatDateTime } from '@/utils/formatters';

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationService.list({ page: 1, limit: 30, unreadOnly });
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      const res = await notificationService.markRead(id);
      setUnreadCount(res.unreadCount);
      setItems((prev) =>
        prev.map((item) => (item._id === id ? { ...item, isRead: true } : item))
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to mark notification as read.'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to mark all as read.'));
    }
  };

  return (
    <PortalLayout
      title="Notification Center"
      subtitle="Stay updated on application submissions, verification progress, and review remarks"
    >
      <div className="space-y-5">
        <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                !unreadOnly ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              All Notifications
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                unreadOnly ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button type="button" onClick={handleMarkAllRead} className="btn-secondary text-xs">
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </button>
          )}
        </div>

        {loading && (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        )}

        {!loading && error && <ErrorState message={error} onRetry={loadNotifications} />}

        {!loading && !error && items.length === 0 && (
          <EmptyState
            icon={Bell}
            title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
            description="Notifications regarding application updates and verification reviews will appear here."
          />
        )}

        {!loading && !error && items.length > 0 && (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n._id}
                className={`card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center ${
                  !n.isRead ? 'border-indigo-200 bg-indigo-50/30' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />}
                    <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n._id)}
                    className="btn-secondary shrink-0 text-xs"
                  >
                    Mark as Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
