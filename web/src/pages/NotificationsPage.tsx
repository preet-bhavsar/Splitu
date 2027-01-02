import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { formatRelativeTime } from '@/lib/utils';

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppStore();
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread notification${unread === 1 ? '' : 's'}`}
        action={
          unread > 0 ? (
            <Button variant="outline" onClick={markAllNotificationsRead}>
              <CheckCheck size={16} /> Mark All Read
            </Button>
          ) : null
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} />}
          title="All caught up!"
          description="New group invites, expenses, payment requests, and confirmations will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <Link
              key={n.id}
              to={n.href}
              onClick={() => markNotificationRead(n.id)}
              className="block"
            >
              <Card
                className={`transition-colors hover:border-[#FF7A00]/50 ${
                  n.readAt ? 'bg-[#171719]' : 'border-[#FF7A00]/35 bg-[#FF7A00]/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white">{n.title}</p>
                      {!n.readAt ? <Badge tone="emerald">New</Badge> : null}
                    </div>
                    <p className="mt-1 text-sm text-[#A1A1AA]">{n.body}</p>
                  </div>
                  <span className="shrink-0 text-xs text-[#71717A]">{formatRelativeTime(n.createdAt)}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
