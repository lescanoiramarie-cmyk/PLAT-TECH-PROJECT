'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Upload, X, Loader2, PenSquare } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import ScrollReveal from '@/components/ui/ScrollReveal';
import PrimaryButton from '@/components/ui/PrimaryButton';
const TiptapEditor = dynamic(() => import('@/components/community/TiptapEditor'), { ssr: false });
import { TAG_LABELS } from '@/components/community/PostCard';
import { useCreatePost } from '@/hooks/useCommunity';
import { useEditablePost, useUpdatePost } from '@/hooks/usePostActions';
import PawprintLoader from '@/components/ui/PawprintLoader';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { resizeAndConvertToWebP } from '@/lib/imageUtils';
import { POST_STATUSES, POST_STATUS_INFO, toPostStatus, type PostStatus } from '@/lib/posts';

const ALL_TAGS = ['success_story', 'fundraiser', 'virtual_adoption', 'tips', 'discussion', 'lost_found'];

function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80)
        + '-' + Date.now().toString(36);
}

interface CommunityWriteProps {
    postId?: string;
    /** In the admin panel: status and pin can be set, and the editor stays in the panel */
    admin?: boolean;
}

/** Write a new post, or edit an existing one when `postId` is given. */
const CommunityWrite = ({ postId, admin = false }: CommunityWriteProps) => {
    const router = useRouter();
    const { isAuthenticated, isLoading: authLoading, isAdmin, user } = useAuth();
    const createPost = useCreatePost();
    const updatePost = useUpdatePost();
    const { data: existing, isLoading: postLoading } = useEditablePost(postId);
    const isEditing = !!postId;
    const isSaving = createPost.isPending || updatePost.isPending;

    const [title, setTitle] = useState('');
    const [content, setContent] = useState<Record<string, unknown> | null>(null);
    const [contentText, setContentText] = useState('');
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [featuredImageUrl, setFeaturedImageUrl] = useState('');
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [loadedId, setLoadedId] = useState<string | null>(null);
    const [status, setStatus] = useState<PostStatus>('published');
    const [pinned, setPinned] = useState(false);
    const listHref = admin ? '/admin/posts' : '/';
    const postHref = (post: { id: string; slug: string }) => admin ? `/admin/posts/${post.id}` : `/community/${post.slug}`;

    // Fill the form once, when the post to edit has loaded
    useEffect(() => {
        if (!existing || loadedId === existing.id) return;
        setTitle(existing.title);
        setContent(existing.content as Record<string, unknown>);
        setContentText(existing.content_text);
        setSelectedTags(existing.tags);
        setFeaturedImageUrl(existing.featured_image_url ?? '');
        setStatus(toPostStatus(existing.status));
        setPinned(existing.is_pinned);
        setLoadedId(existing.id);
    }, [existing, loadedId]);

    const handleEditorChange = useCallback((json: Record<string, unknown>, text: string) => {
        setContent(json);
        setContentText(text);
    }, []);

    const toggleTag = (tag: string) => {
        setSelectedTags(prev =>
            prev.includes(tag)
                ? prev.filter(t => t !== tag)
                : prev.length < 3
                    ? [...prev, tag]
                    : prev
        );
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;

        setUploading(true);
        try {
            // Convert to WebP (max 1600px wide, 85% quality)
            const webpBlob = await resizeAndConvertToWebP(file, 1600, 0.85);
            const fileName = `${user.id}/${Date.now()}.webp`;

            const { error: uploadError } = await supabase.storage
                .from('community-images')
                .upload(fileName, webpBlob, {
                    contentType: 'image/webp',
                });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from('community-images')
                .getPublicUrl(fileName);

            setFeaturedImageUrl(urlData.publicUrl);
        } catch (err) {
            console.error('Upload error:', err);
            setError('Failed to upload image. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    const handlePublish = async () => {
        if (!title.trim()) {
            setError('Please add a title');
            return;
        }
        if (!content || !contentText.trim()) {
            setError('Please write some content');
            return;
        }
        if (selectedTags.length === 0) {
            setError('Please select at least one tag');
            return;
        }

        setError('');
        const moderation = admin ? { status, is_pinned: pinned } : {};
        try {
            if (existing) {
                const post = await updatePost.mutateAsync({
                    id: existing.id,
                    title: title.trim(),
                    content,
                    content_text: contentText,
                    tags: selectedTags,
                    featured_image_url: featuredImageUrl || null,
                    ...moderation,
                });
                router.push(postHref(post));
                return;
            }

            const post = await createPost.mutateAsync({
                title: title.trim(),
                slug: slugify(title),
                content,
                content_text: contentText,
                tags: selectedTags,
                featured_image_url: featuredImageUrl || undefined,
                ...moderation,
            });

            router.push(postHref(post));
        } catch (err) {
            console.error('Publish error:', err);
            setError(isEditing ? 'Failed to save your changes. Please try again.' : 'Failed to publish. Please try again.');
        }
    };

    if (authLoading || (isAuthenticated && isEditing && (postLoading || (existing && loadedId !== existing.id)))) {
        return <PawprintLoader fullScreen size="lg" message="Loading..." />;
    }

    if (isAuthenticated && isEditing && (!existing || (existing.author_id !== user?.id && !isAdmin))) {
        return (
            <div className="flex min-h-[70vh] items-center justify-center bg-playful-cream px-4">
                <div className="rounded-[2rem] bg-white p-10 text-center shadow-soft">
                    <h1 className="mb-2 font-heading text-2xl font-black text-playful-text">This post cannot be edited</h1>
                    <p className="mb-6 text-sm text-gray-500">It was removed, or it belongs to another member.</p>
                    <Link href={admin ? '/admin/posts' : '/community/my-posts'}><PrimaryButton>{admin ? 'All Posts' : 'My Posts'}</PrimaryButton></Link>
                </div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return (
            <div className="pt-4 lg:pt-8 pb-16 bg-playful-cream min-h-screen">
                <div className="max-w-4xl mx-auto px-4 lg:px-6 text-center py-16">
                    <div className="bg-white rounded-[2rem] p-8 md:p-12 shadow-soft border border-gray-100 max-w-md mx-auto">
                        <div className="bg-playful-coral/10 p-4 rounded-2xl w-fit mx-auto mb-4">
                            <PenSquare className="w-8 h-8 text-playful-coral" />
                        </div>
                        <h1 className="text-2xl font-heading font-black text-playful-text mb-2">
                            {isEditing ? 'Sign in to edit your post' : 'Sign in to write a post'}
                        </h1>
                        <p className="text-sm text-gray-500 mb-6">
                            Share your stories with the community
                        </p>
                        <Link href={`/login?redirect=${encodeURIComponent(isEditing ? `/community/edit/${postId}` : '/community/write')}`} prefetch={false}>
                            <PrimaryButton size="lg" className="w-full justify-center">Sign In</PrimaryButton>
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={admin ? 'pb-8' : 'pt-4 lg:pt-8 pb-16 bg-playful-cream min-h-screen'}>
            <div className={admin ? 'max-w-3xl' : 'max-w-3xl mx-auto px-3 sm:px-4 lg:px-6'}>
                {/* Back link */}
                <ScrollReveal mode="fade-up" width="100%">
                    <Link
                        href={listHref}
                        prefetch={false}
                        className="inline-flex items-center gap-2 text-gray-500 hover:text-playful-coral font-bold mb-4 sm:mb-6 transition-colors text-sm"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        {admin ? 'Back to Posts' : 'Back to Feed'}
                    </Link>
                </ScrollReveal>

                {/* Form */}
                <ScrollReveal mode="fade-up" delay={0.1} width="100%">
                    <div className="bg-white rounded-2xl sm:rounded-[1.75rem] shadow-soft border border-gray-100 overflow-hidden">
                        {/* Title Section — redesigned for better mobile UX */}
                        <div className="px-4 sm:px-6 pt-5 sm:pt-6 pb-4">
                            <div className="flex items-center gap-2 mb-3">
                                <div className="bg-playful-coral/10 p-1.5 rounded-lg">
                                    <PenSquare className="w-3.5 h-3.5 text-playful-coral" />
                                </div>
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                                    {isEditing ? 'Edit Post' : 'Post Title'}
                                </label>
                            </div>
                            <input
                                type="text"
                                placeholder="What's on your mind?"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full text-lg sm:text-xl md:text-2xl font-heading font-bold text-playful-text placeholder-gray-300 bg-transparent border-none outline-none focus:ring-0 pb-3"
                                maxLength={200}
                            />
                            <div className="flex items-center justify-between">
                                <div className="h-0.5 flex-1 bg-gradient-to-r from-playful-coral via-playful-yellow to-playful-teal rounded-full" />
                                <span className="text-[10px] text-gray-300 font-medium ml-3 flex-shrink-0">{title.length}/200</span>
                            </div>
                        </div>

                        <div className="px-4 sm:px-6 pb-5 sm:pb-6 space-y-5 sm:space-y-6">

                        {/* Featured Image */}
                        <div>
                            <label className="text-xs sm:text-sm font-bold text-gray-500 uppercase tracking-wider mb-2 block">
                                Featured Image (optional)
                            </label>
                            {featuredImageUrl ? (
                                <div className="relative rounded-xl sm:rounded-2xl overflow-hidden">
                                    <img
                                        src={featuredImageUrl}
                                        alt="Featured"
                                        className="w-full h-40 sm:h-48 object-cover"
                                    />
                                    <button
                                        onClick={() => setFeaturedImageUrl('')}
                                        className="absolute top-3 right-3 bg-white/90 p-1.5 rounded-full hover:bg-red-50 transition-colors"
                                    >
                                        <X className="h-4 w-4 text-red-500" />
                                    </button>
                                </div>
                            ) : (
                                <label className="flex items-center justify-center gap-3 py-6 sm:py-8 border-2 border-dashed border-gray-200 rounded-xl sm:rounded-2xl cursor-pointer hover:border-playful-coral hover:bg-playful-cream/50 transition-all">
                                    {uploading ? (
                                        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                                    ) : (
                                        <>
                                            <Upload className="h-5 w-5 sm:h-6 sm:w-6 text-gray-400" />
                                            <span className="text-sm text-gray-400 font-medium">Click to upload</span>
                                        </>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                        className="hidden"
                                        disabled={uploading}
                                    />
                                </label>
                            )}
                        </div>

                        {/* Tags */}
                        <div>
                            <label className="text-xs sm:text-sm font-bold text-gray-500 uppercase tracking-wider mb-3 block">
                                Tags (select up to 3)
                            </label>
                            <div className="flex flex-wrap gap-2">
                                {ALL_TAGS.map(tag => {
                                    const isSelected = selectedTags.includes(tag);
                                    return (
                                        <button
                                            key={tag}
                                            onClick={() => toggleTag(tag)}
                                            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-full font-bold text-xs sm:text-sm transition-all duration-200 ${isSelected
                                                ? 'bg-playful-coral text-white shadow-md'
                                                : 'bg-white text-gray-500 hover:bg-playful-cream border border-gray-100'
                                                }`}
                                        >
                                            {TAG_LABELS[tag] || tag}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Editor */}
                        <div>
                            <label className="text-xs sm:text-sm font-bold text-gray-500 uppercase tracking-wider mb-3 block">
                                Content
                            </label>
                            <TiptapEditor key={existing?.id ?? 'new'} content={existing ? (existing.content as Record<string, unknown>) : undefined} onChange={handleEditorChange} />
                        </div>

                        {admin && (
                            <fieldset className="rounded-xl border border-gray-200 p-4">
                                <legend className="px-1 text-xs sm:text-sm font-bold text-gray-500 uppercase tracking-wider">Admin options</legend>
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                    <div className="sm:w-64">
                                        <label htmlFor="post-status" className="mb-1 block text-sm font-semibold text-gray-700">Status</label>
                                        <select id="post-status" value={status} onChange={(e) => setStatus(toPostStatus(e.target.value))} className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-playful-text focus:outline-none focus:ring-2 focus:ring-playful-teal/30">
                                            {POST_STATUSES.map((value) => <option key={value} value={value}>{POST_STATUS_INFO[value].label}</option>)}
                                        </select>
                                    </div>
                                    <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-gray-700">
                                        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
                                        Pin to the top of the feed
                                    </label>
                                </div>
                                <p className="mt-2 text-xs text-gray-500">{POST_STATUS_INFO[status].description}</p>
                            </fieldset>
                        )}

                        {/* Error */}
                        {error && (
                            <div className="bg-red-50 text-red-600 px-4 py-3 rounded-xl font-medium text-sm">
                                {error}
                            </div>
                        )}

                        {/* Publish — stacked on mobile, inline on desktop */}
                        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 sm:gap-4 pt-3 sm:pt-4 border-t border-gray-50">
                            <Link href={existing ? postHref(existing) : listHref} prefetch={false} className="w-full sm:w-auto">
                                <button className="w-full sm:w-auto px-6 py-3 text-gray-500 font-bold hover:text-playful-text transition-colors text-center rounded-xl hover:bg-gray-50">
                                    Cancel
                                </button>
                            </Link>
                            <PrimaryButton
                                size="lg"
                                onClick={handlePublish}
                                disabled={isSaving || uploading}
                                className="px-8 sm:px-10 shadow-lg w-full sm:w-auto justify-center"
                            >
                                {isSaving ? (
                                    <>
                                        <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                                        {isEditing ? 'Saving...' : 'Publishing...'}
                                    </>
                                ) : (
                                    isEditing ? 'Save Changes' : admin && status !== 'published' ? 'Save Post' : 'Publish Post'
                                )}
                            </PrimaryButton>
                        </div>

                        </div>{/* close inner px-6 div */}
                    </div>{/* close card div */}
                </ScrollReveal>
            </div>
        </div>
    );
};

export default CommunityWrite;
