'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CheckCheck, ClipboardList, FileText, Heart, Loader2, MessageCircle, PawPrint, Trash2, UserPlus, type LucideIcon } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useClearReadNotifications, useMarkNotificationsRead, useNotifications, type AppNotification } from '@/hooks/useNotifications';
import { toAdminPath } from '@/lib/admin-path';
import { safeNextPath } from '@/lib/safe-path';

const ICONS: Record<string, { icon: LucideIcon; color: string; bg: string }> = {
    message: { icon: MessageCircle, color: 'text-blue-500', bg: 'bg-blue-50' },
    adoption: { icon: PawPrint, color: 'text-playful-coral-text', bg: 'bg-playful-coral/10' },
    application: { icon: ClipboardList, color: 'text-playful-teal-text', bg: 'bg-playful-teal/10' },
    post: { icon: FileText, color: 'text-yellow-700', bg: 'bg-yellow-50' },
    like: { icon: Heart, color: 'text-red-400', bg: 'bg-red-50' },
    comment: { icon: MessageCircle, color: 'text-blue-400', bg: 'bg-blue-50' },
    follow: { icon: UserPlus, color: 'text-green-500', bg: 'bg-green-50' },
};
const DEFAULT_ICON = { icon: Bell, color: 'text-gray-500', bg: 'bg-gray-100' };

export default function NotificationBell() {
    const { isAuthenticated, isAdmin } = useAuth();
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const { data, isLoading, isError, refetch } = useNotifications();
    const markRead = useMarkNotificationsRead();
    const clearRead = useClearReadNotifications();

    const unread = isAuthenticated ? data?.unread ?? 0 : 0;
    const items = data?.items ?? [];

    useEffect(() => setOpen(false), [pathname]);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: PointerEvent) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            buttonRef.current?.focus();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const select = (item: AppNotification) => {
        if (!item.read) markRead.mutate({ id: item.id });
        setOpen(false);
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
                aria-expanded={open}
                aria-haspopup="dialog"
                title="Notifications"
                className={`relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-gray-600 transition-colors hover:bg-gray-100 hover:text-playful-text ${open ? 'bg-gray-100 text-playful-text' : ''}`}
            >
                <Bell aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
                {unread > 0 && (
                    <span aria-hidden="true" className="absolute -right-0.5 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-playful-coral-text px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                        {unread > 99 ? '99+' : unread}
                    </span>
                )}
            </button>

            {open && (
                <div
                    role="dialog"
                    aria-label="Notifications"
                    className="fixed inset-x-3 top-16 z-[70] overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]"
                >
                    <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
                        <h2 className="font-heading text-base font-bold text-playful-text">Notifications</h2>
                        {unread > 0 && (
                            <button
                                type="button"
                                onClick={() => markRead.mutate({})}
                                disabled={markRead.isPending}
                                className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-playful-teal-text hover:bg-gray-50 disabled:opacity-50"
                            >
                                <CheckCheck aria-hidden="true" className="h-4 w-4" /> Mark all as read
                            </button>
                        )}
                    </div>

                    <div className="max-h-[min(26rem,65vh)] overflow-y-auto">
                        {!isAuthenticated ? (
                            <p className="px-5 py-8 text-center text-sm text-gray-500">
                                <Link href={`/login?redirect=${encodeURIComponent(pathname)}`} className="font-semibold text-playful-teal-text underline">Sign in</Link> to see your notifications.
                            </p>
                        ) : isLoading ? (
                            <p role="status" className="flex items-center justify-center gap-2 px-5 py-8 text-sm text-gray-500">
                                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> Loading…
                            </p>
                        ) : isError ? (
                            <p role="alert" className="px-5 py-8 text-center text-sm text-gray-500">
                                Notifications could not be loaded.{' '}
                                <button type="button" onClick={() => refetch()} className="font-semibold text-playful-teal-text underline">Try again</button>
                            </p>
                        ) : items.length === 0 ? (
                            <div className="px-5 py-8 text-center">
                                <Bell aria-hidden="true" className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                                <p className="text-sm font-medium text-gray-600">No notifications yet</p>
                                <p className="mt-1 text-xs text-gray-500">New messages and adoption updates appear here.</p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-gray-100">
                                {items.map((item) => <NotificationRow key={item.id} item={item} href={item.link ? notificationHref(item.link, isAdmin) : null} onSelect={() => select(item)} />)}
                            </ul>
                        )}
                    </div>

                    {isAuthenticated && items.some((item) => item.read) && (
                        <div className="border-t border-gray-100 p-1.5">
                            <button
                                type="button"
                                onClick={() => clearRead.mutate()}
                                disabled={clearRead.isPending}
                                className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                            >
                                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> Clear read notifications
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/** Notifications were written for members; admins open the same thing in the admin panel. */
function notificationHref(link: string, isAdmin: boolean) {
    const path = safeNextPath(link);
    return isAdmin ? toAdminPath(path) : path;
}

function NotificationRow({ item, href, onSelect }: { item: AppNotification; href: string | null; onSelect: () => void }) {
    const { icon: Icon, color, bg } = ICONS[item.type] ?? DEFAULT_ICON;
    const className = `flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 ${item.read ? '' : 'bg-playful-coral/5'}`;
    const content = (
        <>
            <span className={`${bg} mt-0.5 shrink-0 rounded-lg p-2`}><Icon aria-hidden="true" className={`h-4 w-4 ${color}`} /></span>
            <span className="min-w-0 flex-1">
                <span className={`block break-words text-sm leading-snug ${item.read ? 'text-gray-600' : 'font-semibold text-playful-text'}`}>{item.message}</span>
                <span className="mt-0.5 block text-xs text-gray-500">{formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}</span>
            </span>
            {!item.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-playful-coral-text"><span className="sr-only">Unread</span></span>}
        </>
    );
    return (
        <li>
            {href
                ? <Link href={href} onClick={onSelect} className={className}>{content}</Link>
                : <button type="button" onClick={onSelect} className={className}>{content}</button>}
        </li>
    );
}
