/** Statuses of community posts, shared by the admin pages. */

export const POST_STATUSES = ['published', 'draft', 'flagged', 'removed'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const POST_STATUS_INFO: Record<PostStatus, { label: string; description: string; badge: string; dot: string }> = {
    published: { label: 'Published', description: 'Everyone can read it.', badge: 'bg-green-50 text-green-700', dot: 'bg-green-500' },
    draft: { label: 'Draft', description: 'Only the author and the admins can read it.', badge: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' },
    flagged: { label: 'Flagged', description: 'Hidden while the admins look at it.', badge: 'bg-yellow-50 text-yellow-700', dot: 'bg-yellow-500' },
    removed: { label: 'Removed', description: 'Hidden because it breaks the rules. It can be restored.', badge: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
};

export function toPostStatus(value: string): PostStatus {
    return (POST_STATUSES as readonly string[]).includes(value) ? (value as PostStatus) : 'draft';
}

export interface AdminPost {
    id: string;
    title: string;
    slug: string;
    status: string;
    tags: string[];
    content_text: string;
    featured_image_url: string | null;
    like_count: number;
    comment_count: number;
    view_count: number;
    is_pinned: boolean;
    created_at: string;
    updated_at: string;
    author_id: string;
    author_name: string;
}

export const POST_SORTS = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'likes', label: 'Most likes' },
    { value: 'comments', label: 'Most comments' },
    { value: 'views', label: 'Most views' },
] as const;
export type PostSort = (typeof POST_SORTS)[number]['value'];

export interface PostFilters {
    search: string;
    tag: string;
    /** 'all', 'pinned', or the id of an author */
    show: string;
}

/** Everything except the status, which has its own tabs with counts. */
export function filterPosts<T extends AdminPost>(posts: T[], { search, tag, show }: PostFilters): T[] {
    const query = search.trim().toLowerCase();
    return posts.filter((post) =>
        (tag === 'all' || post.tags.includes(tag))
        && (show === 'all' || (show === 'pinned' ? post.is_pinned : post.author_id === show))
        && (!query
            || post.title.toLowerCase().includes(query)
            || post.author_name.toLowerCase().includes(query)
            || post.content_text.toLowerCase().includes(query)
            || post.tags.some((item) => item.replace('_', ' ').toLowerCase().includes(query))));
}

export function sortPosts<T extends AdminPost>(posts: T[], sort: PostSort): T[] {
    const time = (post: T) => Date.parse(post.created_at);
    const compare: Record<PostSort, (a: T, b: T) => number> = {
        newest: (a, b) => time(b) - time(a),
        oldest: (a, b) => time(a) - time(b),
        likes: (a, b) => b.like_count - a.like_count || time(b) - time(a),
        comments: (a, b) => b.comment_count - a.comment_count || time(b) - time(a),
        views: (a, b) => b.view_count - a.view_count || time(b) - time(a),
    };
    return [...posts].sort(compare[sort]);
}
