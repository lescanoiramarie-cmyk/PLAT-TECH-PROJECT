'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Eye, Heart, Loader2, MessageCircle, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminPost, useDeletePosts, useModeratePosts } from '@/hooks/useAdminPosts';
import { POST_STATUS_INFO, toPostStatus, type PostStatus } from '@/lib/posts';
import { TAG_LABELS } from '@/components/community/PostCard';
import TiptapRenderer from '@/components/community/TiptapRenderer';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PostStat from '@/components/ui/PostStat';
import StatusMenu from '../StatusMenu';
import AdminComments from './AdminComments';

const actionClass = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50';

/** One post with everything an admin can do with it. Posts of other users can only be deleted. */
export default function AdminPostView({ idOrSlug }: { idOrSlug: string }) {
    const router = useRouter();
    const { user } = useAuth();
    const { data: post, isLoading, isError, refetch } = useAdminPost(idOrSlug);
    const moderate = useModeratePosts();
    const remove = useDeletePosts();
    const [confirming, setConfirming] = useState(false);

    const back = (
        <Link href="/admin/posts" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-playful-coral-text">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to Posts
        </Link>
    );

    if (isLoading) return <p role="status" className="flex items-center gap-2 py-20 text-gray-500"><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading post...</p>;
    if (isError) return <div>{back}<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">The post could not be loaded. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button></div></div>;
    if (!post) return <div>{back}<p className="rounded-2xl bg-white p-10 text-center text-gray-600">This post does not exist any more.</p></div>;

    const change = async (changes: { status?: PostStatus; is_pinned?: boolean }, message: string) => {
        try {
            await moderate.mutateAsync({ ids: [post.id], changes });
            toast.success(message);
        } catch (error) {
            console.error('Failed to change the post:', error);
            toast.error('The post could not be changed. Please try again.');
        }
    };

    const deletePost = async () => {
        try {
            await remove.mutateAsync([post.id]);
            toast.success(`"${post.title}" was deleted`);
            router.replace('/admin/posts');
        } catch (error) {
            console.error('Failed to delete the post:', error);
            toast.error('The post could not be deleted. Please try again.');
            setConfirming(false);
        }
    };

    const isMine = post.author_id === user?.id;
    const edited = Date.parse(post.updated_at) - Date.parse(post.created_at) > 60_000;

    return (
        <div className="max-w-4xl">
            {back}
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <StatusMenu status={post.status} title={post.title} disabled={moderate.isPending} onChange={isMine ? (status) => change({ status }, `The post is now ${POST_STATUS_INFO[status].label.toLowerCase()}`) : undefined} />
                <span className="mr-auto text-xs text-gray-500">{POST_STATUS_INFO[toPostStatus(post.status)].description}</span>
                {isMine && <Link href={`/admin/posts/${post.id}/edit`} className={actionClass}><Pencil aria-hidden="true" className="h-4 w-4" /> Edit</Link>}
                {isMine && <button type="button" disabled={moderate.isPending} onClick={() => change({ is_pinned: !post.is_pinned }, post.is_pinned ? 'The post is no longer pinned' : 'The post is pinned to the top of the feed')} className={actionClass}>
                    {post.is_pinned ? <><PinOff aria-hidden="true" className="h-4 w-4" /> Unpin</> : <><Pin aria-hidden="true" className="h-4 w-4" /> Pin</>}
                </button>}
                <button type="button" onClick={() => setConfirming(true)} className={`${actionClass} !text-red-600 hover:!bg-red-50`}><Trash2 aria-hidden="true" className="h-4 w-4" /> Delete</button>
            </div>

            <article className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-soft">
                {post.featured_image_url && <img src={post.featured_image_url} alt="" className="max-h-96 w-full bg-gray-50 object-contain" />}
                <div className="p-5 sm:p-8">
                    <div className="mb-3 flex flex-wrap gap-2">
                        {post.is_pinned && <span className="inline-flex items-center gap-1 rounded-full bg-playful-coral/10 px-2.5 py-1 text-xs font-bold text-playful-coral-text"><Pin aria-hidden="true" className="h-3 w-3" /> Pinned</span>}
                        {post.tags.map((tag) => <span key={tag} className="rounded-full bg-playful-cream px-2.5 py-1 text-xs font-bold text-playful-text">{TAG_LABELS[tag] ?? tag}</span>)}
                    </div>
                    <h1 className="break-words font-heading text-2xl font-black text-playful-text sm:text-4xl">{post.title}</h1>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-100 pb-5 text-sm text-gray-500">
                        <span>By <strong className="text-playful-text">{post.author_name}</strong></span>
                        <time dateTime={post.created_at}>{format(new Date(post.created_at), 'MMM d, yyyy, h:mm a')}</time>
                        {edited && <span>Edited <time dateTime={post.updated_at}>{format(new Date(post.updated_at), 'MMM d, yyyy')}</time></span>}
                        <span className="flex items-center gap-3">
                            <PostStat icon={Heart} label="Likes" value={post.like_count} className="fill-current text-red-500" />
                            <PostStat icon={MessageCircle} label="Comments" value={post.comment_count} />
                            <PostStat icon={Eye} label="Views" value={post.view_count} />
                        </span>
                        {!isMine && (
                            <Link href={`/admin/messages?to=${post.author_id}`} className="inline-flex items-center gap-1.5 font-semibold text-playful-teal-text hover:underline">
                                <MessageCircle aria-hidden="true" className="h-4 w-4" /> Message the author
                            </Link>
                        )}
                    </div>
                    <div className="mt-6 break-words">
                        {post.content && typeof post.content === 'object' && Object.keys(post.content).length > 0
                            ? <TiptapRenderer content={post.content as Record<string, unknown>} />
                            : <p className="whitespace-pre-wrap leading-relaxed text-gray-700">{post.content_text}</p>}
                    </div>
                </div>
            </article>

            <AdminComments postId={post.id} />

            <ConfirmDialog
                isOpen={confirming}
                onClose={() => setConfirming(false)}
                onConfirm={deletePost}
                title="Delete this post?"
                message={`"${post.title}" and its comments will be deleted for good.${isMine ? ' To only hide it, use "Removed".' : ''}`}
                confirmLabel="Delete"
                variant="danger"
                loading={remove.isPending}
            />
        </div>
    );
}
