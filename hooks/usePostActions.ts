'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/lib/supabase/types';

const POST_QUERIES = ['community-posts', 'community-post', 'related-posts', 'my-posts', 'editable-post', 'admin-posts', 'admin-post'];

export function useRefreshPosts() {
    const queryClient = useQueryClient();
    return () => POST_QUERIES.forEach((key) => { void queryClient.invalidateQueries({ queryKey: [key] }); });
}

/** The signed-in member's own posts, in any status. */
export function useMyPosts() {
    const { user } = useAuth();

    return useQuery({
        queryKey: ['my-posts', user?.id],
        enabled: !!user?.id,
        staleTime: 10_000,
        queryFn: async () => {
            const { data, error } = await supabase
                .from('community_posts')
                .select('id, title, slug, status, tags, featured_image_url, like_count, comment_count, view_count, created_at, updated_at, author_id')
                .eq('author_id', user!.id)
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data ?? [];
        },
    });
}

/** Load one post into the editor. */
export function useEditablePost(postId: string | undefined) {
    const { user } = useAuth();

    return useQuery({
        queryKey: ['editable-post', postId],
        enabled: !!postId && !!user?.id,
        staleTime: 0,
        gcTime: 0,
        queryFn: async () => {
            const { data, error } = await supabase
                .from('community_posts')
                .select('id, title, slug, content, content_text, tags, featured_image_url, author_id, status, is_pinned')
                .eq('id', postId!)
                .maybeSingle();
            if (error) throw error;
            return data;
        },
    });
}

export function useUpdatePost() {
    const { user } = useAuth();
    const refresh = useRefreshPosts();

    return useMutation({
        mutationFn: async ({ id, content, ...fields }: {
            id: string;
            title: string;
            content: Record<string, unknown>;
            content_text: string;
            tags: string[];
            featured_image_url: string | null;
            status?: string;
            is_pinned?: boolean;
        }) => {
            const { data, error } = await supabase
                .from('community_posts')
                .update({ ...fields, content: content as unknown as Json, updated_at: new Date().toISOString() })
                .eq('id', id)
                .eq('author_id', user?.id ?? '')
                .select('id, slug')
                .maybeSingle();
            if (error) throw error;
            // Row-Level Security hides posts this member may not change.
            if (!data) throw new Error('You can only edit your own posts.');
            return data;
        },
        onSuccess: refresh,
    });
}

export function useDeletePost() {
    const refresh = useRefreshPosts();

    return useMutation({
        mutationFn: async (id: string) => {
            const { data, error } = await supabase.from('community_posts').delete().eq('id', id).select('id').maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('You can only delete your own posts.');
        },
        onSuccess: refresh,
    });
}
