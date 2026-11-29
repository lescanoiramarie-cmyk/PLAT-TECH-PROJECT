'use client';

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { isDatabaseOutdated } from '@/lib/adoption';
import { AMAZON_COLLECTIONS } from '@/views/essentials/collectionsData';
import type { Tables } from '@/lib/supabase/types';

export type Product = Tables<'products'>;

/** Products shown in the store. Admin changes arrive live (see RealtimeSync). */
export function useProducts() {
    return useQuery({
        queryKey: ['products', 'store'],
        staleTime: 60_000,
        queryFn: async (): Promise<Product[]> => {
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .eq('is_active', true)
                .order('sort_order', { ascending: true })
                .order('created_at', { ascending: false });
            // The table does not exist yet: show the starting products
            if (isDatabaseOutdated(error)) return [...AMAZON_COLLECTIONS];
            if (error) throw error;
            return data ?? [];
        },
    });
}

/** Every product, including hidden ones (admins only). */
export function useAllProducts() {
    return useQuery({
        queryKey: ['products', 'admin'],
        staleTime: 0,
        queryFn: async (): Promise<Product[]> => {
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .order('sort_order', { ascending: true })
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data ?? [];
        },
    });
}
