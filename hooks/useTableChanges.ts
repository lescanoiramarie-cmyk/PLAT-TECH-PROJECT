'use client';

import { useEffect, useId, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';

type WatchedTable = 'pet_listings' | 'adoption_applications' | 'notifications' | 'messages' | 'conversations' | 'products';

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
 * Row-Level Security decides which rows reach this browser. Bursts are grouped,
 * and the callback also runs after a reconnect, because changes made while
 * offline are not replayed.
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

        return () => {
            clearTimeout(timer);
            void supabase.removeChannel(channel);
        };
    }, [table, filter, enabled, scope, id]);
}
