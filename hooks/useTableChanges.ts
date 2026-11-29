'use client';

import { useEffect, useId, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';

type WatchedTable = 'pet_listings' | 'adoption_applications' | 'notifications' | 'messages' | 'conversations' | 'products' | 'community_posts' | 'post_comments';

interface Options {
    /** e.g. `user_id=eq.123` (one column, as supported by Supabase Realtime) */
    filter?: string;
    enabled?: boolean;
    /** Subscribe again when this changes, e.g. the signed-in user. */
    scope?: string;
}

/**
 * Run a callback whenever rows of a table change in the database.
 *
 * Row-Level Security decides which rows reach this browser. Bursts are grouped.
 * The callback also runs after a reconnect and when the tab is opened again,
 * because changes made in the meantime are not replayed.
 */
export function useTableChanges(table: WatchedTable, onChange: () => void, { filter, enabled = true, scope = '' }: Options = {}) {
    const id = useId();
    const callback = useRef(onChange);
    useEffect(() => { callback.current = onChange; }, [onChange]);

    useEffect(() => {
        if (!enabled) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let wasSubscribed = false;
        const run = () => {
            clearTimeout(timer);
            timer = setTimeout(() => callback.current(), 150);
        };

        // The topic must be unique per component: two components sharing one
        // channel cannot both add listeners to it.
        const channel = supabase
            .channel(`changes:${table}:${id}:${scope}`)
            .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, run)
            .subscribe((status) => {
                if (status !== 'SUBSCRIBED') return;
                if (wasSubscribed) run();
                wasSubscribed = true;
            });

        const onVisible = () => { if (document.visibilityState === 'visible') run(); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('online', run);

        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('online', run);
            void supabase.removeChannel(channel);
        };
    }, [table, filter, enabled, scope, id]);
}
