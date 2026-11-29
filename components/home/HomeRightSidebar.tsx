'use client';

import Link from 'next/link';
import { PenSquare, Clock, BookOpen, Award, Sparkles, Eye, PawPrint } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useMyAdoptions } from '@/hooks/useAdoptions';
import { ApplicationStatusBadge } from '@/components/adoptions/AdoptionTimeline';
import { useMyPosts } from '@/hooks/usePostActions';
import { isOpenApplication } from '@/lib/adoption';

const HomeRightSidebar = () => {
    const { isAuthenticated, user, profile } = useAuth();
    const { data: adoptions = [] } = useMyAdoptions();
    const { data: myPosts = [] } = useMyPosts();
    const recentPosts = myPosts.filter(post => post.status === 'published').slice(0, 3);

    const displayName = profile?.display_name || user?.email?.split('@')[0] || 'there';

    return (
        <aside className="hidden xl:block w-[300px] flex-shrink-0 space-y-5 sticky top-20 self-start">
            {/* Create Post Card */}
            {isAuthenticated && (
                <div className="bg-white rounded-[1.5rem] shadow-soft border border-gray-100 overflow-hidden">
                    <div className="p-5">
                        <p className="text-sm font-medium text-gray-500 mb-3">
                            Hey <span className="font-bold text-playful-text">{displayName}</span>, what&apos;s on your mind?
                        </p>
                        <Link
                            href="/community/write"
                            className="flex items-center justify-center gap-2 w-full py-3 bg-playful-coral text-white rounded-xl font-bold text-sm hover:bg-playful-coral/90 transition-colors shadow-sm"
                        >
                            <PenSquare className="w-4 h-4" />
                            Write a Post
                        </Link>
                    </div>
                </div>
            )}

            {/* History — the member's adoptions */}
            <div className="bg-white rounded-[1.5rem] shadow-soft border border-gray-100 overflow-hidden">
                <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-orange-500/5 to-transparent">
                    <div className="bg-orange-50 p-1.5 rounded-lg">
                        <Eye className="w-4 h-4 text-orange-500" />
                    </div>
                    <h3 className="font-heading font-bold text-playful-text text-sm">History</h3>
                </div>
                {isAuthenticated ? (
                    <>
                        {adoptions.length > 0 ? (
                            <ul className="divide-y divide-gray-50">
                                {adoptions.slice(0, 3).map((adoption) => (
                                    <li key={adoption.id}>
                                        <Link
                                            href={isOpenApplication(adoption.status) ? '/my-adoptions' : '/my-adoptions/history'}
                                            className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-playful-cream/30"
                                        >
                                            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                                                {adoption.pet_image_url
                                                    ? <img src={adoption.pet_image_url} alt="" className="h-full w-full object-cover" />
                                                    : <PawPrint aria-hidden="true" className="h-4 w-4 text-gray-400" />}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-sm font-bold text-playful-text">{adoption.pet_name ?? 'Removed listing'}</span>
                                                <span className="block text-[10px] text-gray-400">{new Date(adoption.status_changed_at).toLocaleDateString()}</span>
                                            </span>
                                            <ApplicationStatusBadge status={adoption.status} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="px-5 py-6 text-center text-xs text-gray-400">Your adoptions will appear here.</p>
                        )}
                        <Link href="/my-adoptions/history" className="block border-t border-gray-100 px-5 py-3 text-center text-xs font-bold text-playful-teal hover:bg-playful-teal/5 transition-colors">
                            View adoption history
                        </Link>
                    </>
                ) : (
                    <div className="px-5 py-6 text-center">
                        <p className="text-xs text-gray-400">Sign in to see your history</p>
                    </div>
                )}
            </div>

            {/* Your Posts */}
            {isAuthenticated && recentPosts.length > 0 && (
                <div className="bg-white rounded-[1.5rem] shadow-soft border border-gray-100 overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-purple-500/5 to-transparent">
                        <div className="bg-purple-50 p-1.5 rounded-lg">
                            <Clock className="w-4 h-4 text-purple-500" />
                        </div>
                        <h3 className="font-heading font-bold text-playful-text text-sm">Your Posts</h3>
                    </div>
                    <div className="divide-y divide-gray-50">
                        {recentPosts.map(post => (
                            <Link
                                key={post.id}
                                href={`/community/${post.slug}`}
                                className="flex items-start gap-3 px-5 py-3 hover:bg-playful-cream/30 transition-colors group"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-playful-text line-clamp-1 group-hover:text-playful-coral transition-colors">
                                        {post.title}
                                    </p>
                                    <p className="text-[10px] text-gray-400 mt-0.5">
                                        {new Date(post.created_at).toLocaleDateString()}
                                    </p>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            )}

            {/* Quick Links */}
            <div className="bg-white rounded-[1.5rem] shadow-soft border border-gray-100 overflow-hidden">
                <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-playful-yellow/10 to-transparent">
                    <div className="bg-playful-yellow/20 p-1.5 rounded-lg">
                        <Sparkles className="w-4 h-4 text-yellow-600" />
                    </div>
                    <h3 className="font-heading font-bold text-playful-text text-sm">Quick Links</h3>
                </div>
                <div className="p-2">
                    {[
                        { href: '/list-pet', label: 'List a Pet', icon: PenSquare, color: 'text-playful-coral' },
                        { href: '/success-stories', label: 'Success Stories', icon: Award, color: 'text-green-500' },
                        { href: '/welcome', label: 'About Pawdoption', icon: BookOpen, color: 'text-playful-teal' },
                    ].map(link => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="flex items-center gap-3 px-4 py-2.5 rounded-xl hover:bg-playful-cream/30 transition-colors text-sm font-medium text-gray-600 hover:text-playful-text"
                        >
                            <link.icon className={`w-4 h-4 ${link.color}`} />
                            {link.label}
                        </Link>
                    ))}
                </div>
            </div>
        </aside>
    );
};

export default HomeRightSidebar;
