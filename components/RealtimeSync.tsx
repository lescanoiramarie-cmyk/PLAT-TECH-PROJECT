'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/hooks/useNotifications';
import { useTableChanges } from '@/hooks/useTableChanges';
import { toAdminPath } from '@/lib/admin-path';

/**
 * Keeps the cached data live on every page, including the admin pages:
 * pet statuses, products, chat messages, adoption progress and notifications.
 */
export default function RealtimeSync() {
    const queryClient = useQueryClient();
    const { user, isAdmin } = useAuth();
    const userId = user?.id ?? '';

    const refresh = useCallback((...keys: string[]) => {
        keys.forEach((key) => { void queryClient.invalidateQueries({ queryKey: [key] }); });
    }, [queryClient]);

    // Everyone, including visitors
    useTableChanges('pet_listings', () => refresh('pets', 'pet', 'petCount', 'my-adoptions'));
    useTableChanges('products', () => refresh('products'));

    // Signed-in members. Row-Level Security limits what each of them receives.
    const member = { enabled: !!userId, scope: userId };
    useTableChanges('adoption_applications', () => refresh('my-adoptions'), member);
    useTableChanges('messages', () => refresh('messages', 'conversations', 'unreadCount'), member);
    useTableChanges('post_comments', () => refresh('post-comments'), member);
    // Not the member feed: every view changes a post, so each visit would reload it for everyone.
    useTableChanges('community_posts', () => refresh('admin-posts', 'admin-post'), { enabled: isAdmin, scope: userId });
    useTableChanges('notifications', () => refresh('notifications'), { ...member, filter: `user_id=eq.${userId}` });

    useNotificationToasts(userId, isAdmin);
    return null;
}

/** Show a toast for notifications that arrive while the page is open. */
function useNotificationToasts(userId: string, isAdmin: boolean) {
    const { data } = useNotifications();
    const lastSeen = useRef<{ userId: string; time: number } | null>(null);

    useEffect(() => {
        if (!userId || !data) return;
        const newest = data.items.reduce((max, item) => Math.max(max, Date.parse(item.created_at)), 0);

        // The first load after sign-in only sets the starting point.
        if (lastSeen.current?.userId !== userId) {
            lastSeen.current = { userId, time: newest };
            return;
        }
        const since = lastSeen.current.time;
        const fresh = data.items.filter((item) => !item.read && Date.parse(item.created_at) > since);
        lastSeen.current.time = Math.max(since, newest);

        // The open conversation already shows its own new messages.
        const here = `${window.location.pathname}${window.location.search}`;
        fresh.slice(0, 3).forEach((item) => {
            if (item.link && (isAdmin ? toAdminPath(item.link) : item.link) === here) return;
            toast(item.message, { id: item.id });
        });
    }, [data, userId, isAdmin]);
}
