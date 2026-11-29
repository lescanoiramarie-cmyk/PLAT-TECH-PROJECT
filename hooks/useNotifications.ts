'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Tables } from '@/lib/supabase/types';

export type AppNotification = Tables<'notifications'>;

const LIST_LIMIT = 30;

/** The newest notifications and the number of unread ones. */
export function useNotifications() {
    const { user } = useAuth();

    return useQuery({
        queryKey: ['notifications', user?.id],
        enabled: !!user?.id,
        // Realtime keeps this current; polling only covers a lost connection.
        refetchInterval: 30_000,
        refetchOnWindowFocus: true,
        staleTime: 10_000,
        queryFn: async (): Promise<{ items: AppNotification[]; unread: number }> => {
            const [list, count] = await Promise.all([
                supabase
                    .from('notifications')
                    .select('*')
                    .eq('user_id', user!.id)
                    .order('created_at', { ascending: false })
                    .limit(LIST_LIMIT),
                supabase
                    .from('notifications')
                    .select('id', { count: 'exact', head: true })
                    .eq('user_id', user!.id)
                    .eq('read', false),
            ]);
            if (list.error) throw list.error;
            if (count.error) throw count.error;
            return { items: list.data ?? [], unread: count.count ?? 0 };
        },
    });
}

/** Mark one notification, all from one link, or every notification as read. */
export function useMarkNotificationsRead() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: async (only: { id?: string; link?: string } = {}) => {
            if (!user) return;
            let query = supabase.from('notifications').update({ read: true }).eq('user_id', user.id).eq('read', false);
            if (only.id) query = query.eq('id', only.id);
            if (only.link) query = query.eq('link', only.link);
            const { error } = await query;
            if (error) throw error;
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    });
}

/** Delete all notifications that were already read. */
export function useClearReadNotifications() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: async () => {
            if (!user) return;
            const { error } = await supabase.from('notifications').delete().eq('user_id', user.id).eq('read', true);
            if (error) throw error;
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    });
}
