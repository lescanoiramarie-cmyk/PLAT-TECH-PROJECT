'use client';

import Link from 'next/link';
import { FileText, Heart, MessageCircle, PenSquare } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useMyPosts } from '@/hooks/usePostActions';
import PostOwnerActions from '@/components/community/PostOwnerActions';
import { TAG_LABELS } from '@/components/community/PostCard';
import PawprintLoader from '@/components/ui/PawprintLoader';
import PrimaryButton from '@/components/ui/PrimaryButton';

export default function MyPosts() {
    const { isAuthenticated, isLoading: authLoading } = useAuth();
    const { data: posts = [], isLoading, isError, refetch } = useMyPosts();

    if (authLoading || (isAuthenticated && isLoading)) {
        return <PawprintLoader fullScreen size="lg" message="Loading your posts..." />;
    }

    if (!isAuthenticated) {
        return (
            <div className="flex min-h-[70vh] items-center justify-center bg-playful-cream px-4">
                <div className="rounded-[2rem] bg-white p-10 text-center shadow-soft">
                    <h1 className="mb-4 font-heading text-2xl font-bold text-playful-text">Sign in to see your posts</h1>
                    <Link href="/login?redirect=/community/my-posts"><PrimaryButton>Sign In</PrimaryButton></Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-playful-cream px-4 pb-16 pt-6 lg:pt-8">
            <div className="mx-auto max-w-4xl">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="font-heading text-3xl font-black text-playful-text md:text-4xl">My Posts</h1>
                        <p className="mt-1 font-medium text-gray-600">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</p>
                    </div>
                    <Link href="/community/write"><PrimaryButton><PenSquare className="mr-2 h-4 w-4" />Write a Post</PrimaryButton></Link>
                </div>

                {isError ? (
                    <div role="alert" className="rounded-2xl bg-white p-10 text-center shadow-soft">
                        <p className="text-gray-600">Your posts could not be loaded.</p>
                        <button type="button" onClick={() => refetch()} className="mt-3 min-h-11 font-semibold text-playful-teal-text underline">Try again</button>
                    </div>
                ) : posts.length === 0 ? (
                    <div className="rounded-[2rem] bg-white p-12 text-center shadow-soft">
                        <FileText aria-hidden="true" className="mx-auto mb-4 h-14 w-14 text-gray-300" />
                        <h2 className="font-heading text-2xl font-bold text-playful-text">No posts yet</h2>
                        <p className="mt-2 text-gray-600">Share a story, a question or a tip with the community.</p>
                    </div>
                ) : (
                    <ul className="space-y-4">
                        {posts.map((post) => (
                            <li key={post.id} className="flex flex-col gap-4 rounded-[1.5rem] border border-gray-100 bg-white p-5 shadow-soft sm:flex-row sm:items-center">
                                {post.featured_image_url && (
                                    <img src={post.featured_image_url} alt="" className="h-36 w-full shrink-0 rounded-xl object-cover sm:h-24 sm:w-32" />
                                )}
                                <div className="min-w-0 flex-1">
                                    <h2 className="break-words font-heading text-lg font-bold text-playful-text">
                                        {post.status === 'published' ? <Link href={`/community/${post.slug}`} className="hover:underline">{post.title}</Link> : post.title}
                                    </h2>
                                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                                        <span>{format(new Date(post.created_at), 'MMM d, yyyy')}</span>
                                        {post.tags.map((tag) => <span key={tag}>{TAG_LABELS[tag] ?? tag}</span>)}
                                        <span className="inline-flex items-center gap-1"><Heart aria-hidden="true" className="h-3 w-3" />{post.like_count}<span className="sr-only"> likes</span></span>
                                        <span className="inline-flex items-center gap-1"><MessageCircle aria-hidden="true" className="h-3 w-3" />{post.comment_count}<span className="sr-only"> comments</span></span>
                                        {post.status !== 'published' && <span className="rounded-full bg-yellow-100 px-2 py-0.5 font-bold capitalize text-yellow-800">{post.status}</span>}
                                    </p>
                                </div>
                                <PostOwnerActions post={post} className="shrink-0" />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
