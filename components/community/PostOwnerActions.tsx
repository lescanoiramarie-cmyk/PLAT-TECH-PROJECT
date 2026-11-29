'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useDeletePost } from '@/hooks/usePostActions';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface PostOwnerActionsProps {
    post: { id: string; title: string; author_id?: string };
    /** Where to go after deleting; stays on the page when left out. */
    redirectAfterDelete?: string;
    className?: string;
}

/** Edit and delete buttons, shown to the author of a post and to admins. */
export default function PostOwnerActions(props: PostOwnerActionsProps) {
    const { user, isAdmin } = useAuth();
    if (!user || !(user.id === props.post.author_id || isAdmin)) return null;
    return <Actions {...props} />;
}

function Actions({ post, redirectAfterDelete, className = '' }: PostOwnerActionsProps) {
    const router = useRouter();
    const deletePost = useDeletePost();
    const [confirming, setConfirming] = useState(false);

    const handleDelete = async () => {
        try {
            await deletePost.mutateAsync(post.id);
            toast.success('The post was deleted.');
            setConfirming(false);
            if (redirectAfterDelete) router.replace(redirectAfterDelete);
        } catch {
            toast.error('The post could not be deleted. Please try again.');
            setConfirming(false);
        }
    };

    return (
        <div className={`flex flex-wrap gap-2 ${className}`}>
            <Link
                href={`/community/edit/${post.id}`}
                prefetch={false}
                aria-label={`Edit ${post.title}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-playful-teal/10 px-4 text-sm font-semibold text-playful-teal-text transition-colors hover:bg-playful-teal/20"
            >
                <Pencil aria-hidden="true" className="h-4 w-4" /> Edit
            </Link>
            <button
                type="button"
                onClick={() => setConfirming(true)}
                aria-label={`Delete ${post.title}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-red-50 px-4 text-sm font-semibold text-red-600 transition-colors hover:bg-red-100"
            >
                <Trash2 aria-hidden="true" className="h-4 w-4" /> Delete
            </button>
            {/* Post cards move on hover, which would trap a fixed dialog inside them */}
            {confirming && createPortal(
                <ConfirmDialog
                    isOpen
                    onClose={() => setConfirming(false)}
                    onConfirm={handleDelete}
                    title="Delete this post?"
                    message={`"${post.title}" and its comments will be deleted. This cannot be undone.`}
                    confirmLabel="Delete"
                    variant="danger"
                    loading={deletePost.isPending}
                />,
                document.body,
            )}
        </div>
    );
}
