'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRefreshPosts } from '@/hooks/usePostActions';
import type { AdminPost, PostStatus } from '@/lib/posts';
import type { Tables } from '@/lib/supabase/types';

const LIST_COLUMNS = 'id, title, slug, status, tags, content_text, featured_image_url, like_count, comment_count, view_count, is_pinned, created_at, updated_at, author_id';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 1000; // the API returns at most this many rows at once

/** Every post in every status, with the author's name. */
export function useAdminPosts() {
    return useQuery({
        queryKey: ['admin-posts'],
        staleTime: 10_000,
        refetchOnWindowFocus: true,
        queryFn: async (): Promise<AdminPost[]> => {
            const posts: Omit<AdminPost, 'author_name'>[] = [];
            for (let from = 0; ; from += PAGE) {
                const { data, error } = await supabase
                    .from('community_posts')
                    .select(LIST_COLUMNS)
                    .order('created_at', { ascending: false })
                    .order('id')
                    .range(from, from + PAGE - 1);
                if (error) throw error;
                posts.push(...(data ?? []));
                if (!data || data.length < PAGE) break;
            }

            const names = new Map<string, string>();
            const authorIds = [...new Set(posts.map((post) => post.author_id))];
            for (let i = 0; i < authorIds.length; i += 100) {
                const { data } = await supabase.from('profiles').select('id, display_name, username').in('id', authorIds.slice(i, i + 100));
                (data ?? []).forEach((profile) => names.set(profile.id, profile.display_name || profile.username || 'Unnamed member'));
            }
            return posts.map((post) => ({ ...post, author_name: names.get(post.author_id) ?? 'Unnamed member' }));
        },
    });
}

export type AdminPostDetail = Tables<'community_posts'> & { author_name: string };

/** One post by id or by slug; null when it does not exist. */
export function useAdminPost(idOrSlug: string) {
    return useQuery({
        queryKey: ['admin-post', idOrSlug],
        staleTime: 0,
        queryFn: async (): Promise<AdminPostDetail | null> => {
            const { data: post, error } = await supabase
                .from('community_posts')
                .select('*')
                .eq(UUID.test(idOrSlug) ? 'id' : 'slug', idOrSlug)
                .maybeSingle();
            if (error) throw error;
            if (!post) return null;
            const { data: profile } = await supabase.from('profiles').select('display_name, username').eq('id', post.author_id).maybeSingle();
            return { ...post, author_name: profile?.display_name || profile?.username || 'Unnamed member' };
        },
    });
}

/** Change the status or the pin of the admin's own posts. Posts of other users can only be deleted. */
export function useModeratePosts() {
    const { user } = useAuth();
    const refresh = useRefreshPosts();
    return useMutation({
        mutationFn: async ({ ids, changes }: { ids: string[]; changes: { status?: PostStatus; is_pinned?: boolean } }) => {
            const { data, error } = await supabase.from('community_posts').update(changes).in('id', ids).eq('author_id', user?.id ?? '').select('id');
            if (error) throw error;
            // Row-Level Security leaves out posts that may not be changed.
            if (data.length !== ids.length) throw new Error('Not every post could be changed.');
        },
        onSettled: refresh,
    });
}

export function useDeletePosts() {
    const refresh = useRefreshPosts();
    return useMutation({
        mutationFn: async (ids: string[]) => {
            const { data, error } = await supabase.from('community_posts').delete().in('id', ids).select('id');
            if (error) throw error;
            if (data.length !== ids.length) throw new Error('Not every post could be deleted.');
        },
        onSettled: refresh,
    });
}

export function useDeleteComment() {
    const refresh = useRefreshPosts();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ id }: { id: string; postId: string }) => {
            const { data, error } = await supabase.from('post_comments').delete().eq('id', id).select('id').maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('The comment could not be deleted.');
        },
        onSettled: (_data, _error, { postId }) => {
            void queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
            refresh();
        },
    });
}
