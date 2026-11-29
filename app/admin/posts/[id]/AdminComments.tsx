'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, MessageCircle, Reply, Send, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useAddComment, usePostComments } from '@/hooks/useCommunity';
import { useDeleteComment } from '@/hooks/useAdminPosts';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

type Comment = NonNullable<ReturnType<typeof usePostComments>['data']>[number];

/** Read, answer and delete the comments of a post. */
export default function AdminComments({ postId }: { postId: string }) {
    const { user, profile } = useAuth();
    const { data: comments = [], isLoading, isError, refetch } = usePostComments(postId);
    const addComment = useAddComment();
    const deleteComment = useDeleteComment();
    const [text, setText] = useState('');
    const [replyTo, setReplyTo] = useState<Comment | null>(null);
    const [deleting, setDeleting] = useState<Comment | null>(null);

    const nameOf = (comment: Comment) => comment.profiles?.display_name || comment.profiles?.username || 'Community member';
    const repliesOf = (id: string) => comments.filter((comment) => comment.parent_comment_id === id);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        const content = text.trim();
        if (!content || addComment.isPending) return;
        try {
            // Replies are one level deep: an answer to a reply belongs to the same thread
            const parentId = replyTo ? replyTo.parent_comment_id ?? replyTo.id : undefined;
            await addComment.mutateAsync({ postId, content, ...(parentId ? { parentId } : {}) });
            setText('');
            setReplyTo(null);
        } catch {
            toast.error('The comment could not be sent. Please try again.');
        }
    };

    const confirmDelete = async () => {
        if (!deleting) return;
        try {
            await deleteComment.mutateAsync({ id: deleting.id, postId });
            toast.success('The comment was deleted');
            if (replyTo?.id === deleting.id) setReplyTo(null);
        } catch {
            toast.error('The comment could not be deleted. Please try again.');
        }
        setDeleting(null);
    };

    const renderComment = (comment: Comment) => (
        <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <strong className="text-playful-text">{nameOf(comment)}{comment.author_id === user?.id && ' (you)'}</strong>
                <time dateTime={comment.created_at} className="text-xs text-gray-500">{format(new Date(comment.created_at), 'MMM d, yyyy, h:mm a')}</time>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{comment.content}</p>
            <div className="mt-1 flex flex-wrap gap-1">
                <button type="button" onClick={() => setReplyTo(comment)} aria-label={`Reply to ${nameOf(comment)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-playful-teal-text hover:bg-gray-50"><Reply aria-hidden="true" className="h-3.5 w-3.5" /> Reply</button>
                {comment.author_id !== user?.id && <Link href={`/admin/messages?to=${comment.author_id}`} aria-label={`Message ${nameOf(comment)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"><MessageCircle aria-hidden="true" className="h-3.5 w-3.5" /> Message</Link>}
                <button type="button" onClick={() => setDeleting(comment)} aria-label={`Delete the comment of ${nameOf(comment)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-50"><Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> Delete</button>
            </div>
        </div>
    );

    const replyCount = deleting ? repliesOf(deleting.id).length : 0;

    return (
        <section aria-labelledby="admin-comments" className="mt-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-soft sm:p-8">
            <h2 id="admin-comments" className="mb-4 font-heading text-xl font-bold text-playful-text">Comments ({comments.length})</h2>

            <form onSubmit={submit} className="mb-6">
                <label htmlFor="admin-comment" className="mb-1 block text-sm font-medium text-gray-600">
                    {replyTo ? <>Reply to {nameOf(replyTo)} <button type="button" onClick={() => setReplyTo(null)} className="ml-2 text-xs underline">Cancel reply</button></> : `Comment as ${profile?.display_name || 'admin'}`}
                </label>
                <textarea id="admin-comment" value={text} onChange={(event) => setText(event.target.value)} rows={3} maxLength={5000} className="w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-playful-teal/30" />
                <div className="mt-2 flex justify-end">
                    <button type="submit" disabled={!text.trim() || addComment.isPending} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-playful-coral-text px-4 text-sm font-semibold text-white hover:bg-playful-coral-text/90 disabled:opacity-50">
                        {addComment.isPending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Send aria-hidden="true" className="h-4 w-4" />}
                        {replyTo ? 'Send reply' : 'Post comment'}
                    </button>
                </div>
            </form>

            {isError ? (
                <p role="alert" className="text-sm text-red-700">The comments could not be loaded. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button></p>
            ) : isLoading ? (
                <p role="status" className="text-sm text-gray-500">Loading comments...</p>
            ) : comments.length === 0 ? (
                <p className="text-sm text-gray-500">No comments yet.</p>
            ) : (
                <ul className="space-y-5">
                    {comments.filter((comment) => !comment.parent_comment_id).map((comment) => (
                        <li key={comment.id}>
                            {renderComment(comment)}
                            {repliesOf(comment.id).length > 0 && (
                                <ul className="ml-3 mt-3 space-y-3 border-l border-gray-200 pl-4">
                                    {repliesOf(comment.id).map((reply) => <li key={reply.id}>{renderComment(reply)}</li>)}
                                </ul>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={confirmDelete}
                title="Delete this comment?"
                message={`The comment of ${deleting ? nameOf(deleting) : ''} will be deleted${replyCount ? ` together with ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}` : ''}. This cannot be undone.`}
                confirmLabel="Delete"
                variant="danger"
                loading={deleteComment.isPending}
            />
        </section>
    );
}
