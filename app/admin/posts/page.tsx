'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Eye, FileText, Heart, Loader2, MessageCircle, Pencil, PenSquare, Pin, PinOff, RefreshCw, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminPosts, useDeletePosts, useModeratePosts } from '@/hooks/useAdminPosts';
import { filterPosts, POST_SORTS, POST_STATUSES, POST_STATUS_INFO, sortPosts, type AdminPost, type PostSort, type PostStatus } from '@/lib/posts';
import { TAG_LABELS } from '@/components/community/PostCard';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PostStat from '@/components/ui/PostStat';
import StatusMenu from './StatusMenu';

const PAGE_SIZE = 20;
const selectClass = 'min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-playful-text focus:outline-none focus:ring-2 focus:ring-playful-teal/30 sm:w-auto';
const iconButton = 'inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors disabled:opacity-50';

export default function PostsPage() {
    return <Suspense fallback={null}><Posts /></Suspense>;
}

function Posts() {
    const { user } = useAuth();
    const mineOnly = useSearchParams().get('author') === 'me';
    const { data: posts = [], isLoading, isError, isFetching, refetch } = useAdminPosts();
    const moderate = useModeratePosts();
    const remove = useDeletePosts();
    const busy = moderate.isPending || remove.isPending;

    const [status, setStatus] = useState<PostStatus | 'all'>('all');
    const [search, setSearch] = useState('');
    const [tag, setTag] = useState('all');
    const [show, setShow] = useState(mineOnly && user ? user.id : 'all');
    const [sort, setSort] = useState<PostSort>('newest');
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [deleting, setDeleting] = useState<AdminPost[] | null>(null);

    /** Changing what is shown starts on the first page with nothing selected. */
    const change = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); setSelected(new Set()); };

    const matching = filterPosts(posts, { search, tag, show });
    const inStatus = status === 'all' ? matching : matching.filter((post) => post.status === status);
    const sorted = sortPosts(inStatus, sort);
    const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    const currentPage = Math.min(page, pages);
    const shown = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    const chosen = shown.filter((post) => selected.has(post.id));
    /** Posts of other users can only be read and deleted. */
    const isMine = (post: AdminPost) => post.author_id === user?.id;
    const tags = [...new Set([...Object.keys(TAG_LABELS), ...posts.flatMap((post) => post.tags)])];
    const authors = [...new Map(posts.map((post) => [post.author_id, post.author_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));

    const apply = async (targets: AdminPost[], changes: { status?: PostStatus; is_pinned?: boolean }, done: string) => {
        try {
            await moderate.mutateAsync({ ids: targets.map((post) => post.id), changes });
            toast.success(targets.length === 1 ? `"${targets[0].title}" ${done}` : `${targets.length} posts ${done}`);
            setSelected(new Set());
        } catch (error) {
            console.error('Failed to change posts:', error);
            toast.error(targets.length === 1 ? 'The post could not be changed. Please try again.' : 'Not every post could be changed. Please check the list.');
        }
    };
    const setPostStatus = (targets: AdminPost[], value: PostStatus) => apply(targets, { status: value }, `${targets.length === 1 ? 'is' : 'are'} now ${POST_STATUS_INFO[value].label.toLowerCase()}`);
    const setPinned = (targets: AdminPost[], value: boolean) => apply(targets, { is_pinned: value }, value ? 'pinned to the top of the feed' : 'no longer pinned');

    const confirmDelete = async () => {
        if (!deleting) return;
        try {
            await remove.mutateAsync(deleting.map((post) => post.id));
            toast.success(deleting.length === 1 ? `"${deleting[0].title}" was deleted` : `${deleting.length} posts were deleted`);
            setSelected(new Set());
        } catch (error) {
            console.error('Failed to delete posts:', error);
            toast.error(deleting.length === 1 ? 'The post could not be deleted. Please try again.' : 'Not every post could be deleted. Please check the list.');
        }
        setDeleting(null);
    };

    const toggle = (id: string) => setSelected((previous) => {
        const next = new Set(previous);
        if (!next.delete(id)) next.add(id);
        return next;
    });

    return (
        <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-3xl font-heading font-bold text-playful-text">Posts</h1>
                    <p className="mt-1 text-gray-500">Write your own posts, and delete posts and comments of other users</p>
                </div>
                <div className="flex gap-2">
                    <button type="button" onClick={() => refetch()} aria-label="Refresh" title="Refresh" className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50">
                        <RefreshCw aria-hidden="true" className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                    </button>
                    <Link href="/admin/posts/new" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-playful-coral-text px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-playful-coral-text/90">
                        <PenSquare aria-hidden="true" className="h-4 w-4" /> Write a Post
                    </Link>
                </div>
            </div>

            {/* Status */}
            <div className="mb-4 flex flex-wrap gap-2">
                {(['all', ...POST_STATUSES] as const).map((value) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={status === value}
                        onClick={() => change(setStatus)(value)}
                        className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${status === value ? 'bg-playful-teal text-white' : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-100'}`}
                    >
                        {value === 'all' ? 'All' : POST_STATUS_INFO[value].label}
                        <span className="ml-1.5 text-xs opacity-75">({value === 'all' ? matching.length : matching.filter((post) => post.status === value).length})</span>
                    </button>
                ))}
            </div>

            {/* Filters */}
            <div className="mb-4 flex flex-col gap-3 xl:flex-row">
                <div className="relative flex-1">
                    <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input type="search" aria-label="Search posts" value={search} onChange={(event) => change(setSearch)(event.target.value)} placeholder="Search title, text, author or tag..." className="min-h-11 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-playful-teal/30" />
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <select aria-label="Tag" value={tag} onChange={(event) => change(setTag)(event.target.value)} className={selectClass}>
                        <option value="all">All tags</option>
                        {tags.map((value) => <option key={value} value={value}>{TAG_LABELS[value] ?? value}</option>)}
                    </select>
                    <select aria-label="Show" value={show} onChange={(event) => change(setShow)(event.target.value)} className={`${selectClass} sm:max-w-[14rem]`}>
                        <option value="all">All authors</option>
                        <option value="pinned">Pinned only</option>
                        {user && <option value={user.id}>My posts</option>}
                        {authors.filter(([id]) => id !== user?.id).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                    <select aria-label="Sort" value={sort} onChange={(event) => change(setSort)(event.target.value as PostSort)} className={selectClass}>
                        {POST_SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
            </div>

            {/* Selected posts */}
            {chosen.length > 0 && (
                <div role="region" aria-label="Selected posts" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-playful-teal/30 bg-playful-teal/10 px-4 py-3 text-sm">
                    <span className="mr-2 font-semibold text-playful-text">{chosen.length} selected</span>
                    {chosen.every(isMine) && POST_STATUSES.map((value) => (
                        <button key={value} type="button" disabled={busy} onClick={() => setPostStatus(chosen, value)} className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                            {value === 'published' ? 'Publish' : value === 'draft' ? 'Make draft' : value === 'flagged' ? 'Flag' : 'Remove'}
                        </button>
                    ))}
                    {chosen.every(isMine) && <button type="button" disabled={busy} onClick={() => setPinned(chosen, true)} className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">Pin</button>}
                    {chosen.every(isMine) && <button type="button" disabled={busy} onClick={() => setPinned(chosen, false)} className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">Unpin</button>}
                    <button type="button" disabled={busy} onClick={() => setDeleting(chosen)} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">Delete</button>
                    <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs font-semibold text-gray-600 underline">Clear</button>
                    {busy && <Loader2 aria-label="Saving" className="h-4 w-4 animate-spin text-gray-500" />}
                </div>
            )}

            {isLoading ? (
                <p role="status" className="flex items-center justify-center gap-2 py-20 text-gray-500"><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading posts...</p>
            ) : isError ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    The posts could not be loaded. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button>
                </div>
            ) : shown.length === 0 ? (
                <div className="rounded-2xl border border-gray-100 bg-white py-16 text-center text-gray-500">
                    <FileText aria-hidden="true" className="mx-auto mb-3 h-10 w-10 text-gray-300" />
                    {posts.length === 0 ? 'No posts yet. Write the first one.' : 'No posts match these filters.'}
                </div>
            ) : (
                <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
                    <div className="min-h-[16rem]">
                        <table className="stack-table w-full text-sm">
                            <thead>
                                <tr className="border-b border-gray-100 bg-gray-50/50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="w-10 px-4 py-3.5">
                                        <input type="checkbox" aria-label="Select all posts on this page" checked={chosen.length === shown.length} onChange={() => setSelected(chosen.length === shown.length ? new Set() : new Set(shown.map((post) => post.id)))} className="h-4 w-4 rounded border-gray-300" />
                                    </th>
                                    <th className="px-4 py-3.5">Post</th>
                                    <th className="px-4 py-3.5">Author</th>
                                    <th className="px-4 py-3.5">Status</th>
                                    <th className="px-4 py-3.5">Activity</th>
                                    <th className="px-4 py-3.5">Date</th>
                                    <th className="px-4 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {shown.map((post) => (
                                    <tr key={post.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                                        <td data-label="Select" className="px-4 py-4">
                                            <input type="checkbox" aria-label={`Select ${post.title}`} checked={selected.has(post.id)} onChange={() => toggle(post.id)} className="h-4 w-4 rounded border-gray-300" />
                                        </td>
                                        <td data-label="Post" className="px-4 py-4">
                                            <div className="min-w-0 lg:max-w-xs">
                                                <Link href={`/admin/posts/${post.id}`} className="font-medium text-playful-text hover:underline">
                                                    {post.is_pinned && <Pin role="img" aria-label="Pinned" className="mr-1.5 inline h-3.5 w-3.5 text-playful-coral" />}
                                                    <span className="break-words">{post.title}</span>
                                                </Link>
                                                <span className="mt-1 flex flex-wrap justify-end gap-1 lg:justify-start">
                                                    {post.tags.map((value) => <span key={value} className="rounded-full bg-playful-cream px-2 py-0.5 text-xs font-medium text-playful-text">{TAG_LABELS[value] ?? value}</span>)}
                                                </span>
                                            </div>
                                        </td>
                                        <td data-label="Author" className="px-4 py-4 text-gray-600">{post.author_name}</td>
                                        <td data-label="Status" className="px-4 py-4">
                                            <StatusMenu status={post.status} title={post.title} disabled={busy} onChange={isMine(post) ? (value) => setPostStatus([post], value) : undefined} />
                                        </td>
                                        <td data-label="Activity" className="px-4 py-4">
                                            <span className="flex items-center gap-3 text-xs text-gray-500">
                                                <PostStat icon={Heart} label="Likes" value={post.like_count} className="fill-current text-red-500" />
                                                <PostStat icon={MessageCircle} label="Comments" value={post.comment_count} />
                                                <PostStat icon={Eye} label="Views" value={post.view_count} />
                                            </span>
                                        </td>
                                        <td data-label="Date" className="px-4 py-4 text-xs text-gray-500">
                                            {new Date(post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                        </td>
                                        <td data-label="Actions" className="px-4 py-4">
                                            <div className="flex items-center justify-end gap-1">
                                                <Link href={`/admin/posts/${post.id}`} title="View" aria-label={`View ${post.title}`} className={`${iconButton} hover:bg-playful-teal/10 hover:text-playful-teal-text`}><Eye className="h-4 w-4" /></Link>
                                                {isMine(post) && <Link href={`/admin/posts/${post.id}/edit`} title="Edit" aria-label={`Edit ${post.title}`} className={`${iconButton} hover:bg-playful-teal/10 hover:text-playful-teal-text`}><Pencil className="h-4 w-4" /></Link>}
                                                {isMine(post) && <button type="button" disabled={busy} onClick={() => setPinned([post], !post.is_pinned)} title={post.is_pinned ? 'Unpin' : 'Pin'} aria-label={`${post.is_pinned ? 'Unpin' : 'Pin'} ${post.title}`} className={`${iconButton} hover:bg-playful-coral/10 hover:text-playful-coral-text`}>
                                                    {post.is_pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                                                </button>}
                                                <button type="button" disabled={busy} onClick={() => setDeleting([post])} title="Delete" aria-label={`Delete ${post.title}`} className={`${iconButton} hover:bg-red-50 hover:text-red-600`}><Trash2 className="h-4 w-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {pages > 1 && (
                <nav aria-label="Pages" className="mt-4 flex items-center justify-center gap-3 text-sm text-gray-600">
                    <button type="button" disabled={currentPage === 1} onClick={() => { setPage(currentPage - 1); setSelected(new Set()); }} aria-label="Previous page" className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                    Page {currentPage} of {pages}
                    <button type="button" disabled={currentPage === pages} onClick={() => { setPage(currentPage + 1); setSelected(new Set()); }} aria-label="Next page" className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                </nav>
            )}

            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={confirmDelete}
                title={deleting?.length === 1 ? 'Delete this post?' : `Delete ${deleting?.length ?? 0} posts?`}
                message={`${deleting?.length === 1 ? `"${deleting[0].title}" and its comments` : 'The posts and their comments'} will be deleted for good.${deleting?.every(isMine) ? ' To only hide a post, use "Removed".' : ''}`}
                confirmLabel="Delete"
                variant="danger"
                loading={remove.isPending}
            />
        </div>
    );
}
