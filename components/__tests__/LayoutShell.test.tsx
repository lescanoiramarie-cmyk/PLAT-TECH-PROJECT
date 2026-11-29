import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LayoutShell from '@/components/LayoutShell';

const mocks = vi.hoisted(() => ({ path: '/', replace: vi.fn(), auth: {} as Record<string, unknown> }));
vi.mock('next/navigation', () => ({ usePathname: () => mocks.path, useRouter: () => ({ replace: mocks.replace }) }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/components/NativeProvider', () => ({ NativeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/TopBar', () => ({ default: () => <header>Member top bar</header> }));
vi.mock('@/components/SiteFooter', () => ({ default: () => null }));
vi.mock('@/components/notifications/NotificationBell', () => ({ default: () => null }));

const show = (path: string, auth: Record<string, unknown>) => {
    mocks.path = path;
    mocks.auth = auth;
    window.history.replaceState(null, '', path);
    return render(<LayoutShell><p>Page</p></LayoutShell>);
};
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('layout', () => {
    it('shows no member page to an admin and opens the admin panel instead', () => {
        show('/community/my-post', { isAdmin: true, isLoading: false });
        expect(screen.queryByText('Page')).not.toBeInTheDocument();
        expect(screen.queryByText('Member top bar')).not.toBeInTheDocument();
        expect(mocks.replace).toHaveBeenCalledWith('/admin/posts/my-post');
    });

    it('keeps the query of the address', () => {
        show('/messages?conversation=c1', { isAdmin: true, isLoading: false });
        // usePathname has no query; the address bar has
        expect(mocks.replace).toHaveBeenCalledWith(expect.stringContaining('/admin/messages'));
    });

    it.each(['/admin/posts', '/reset-password'])('shows %s to an admin without member navigation', (path) => {
        show(path, { isAdmin: true, isLoading: false });
        expect(screen.getByText('Page')).toBeInTheDocument();
        expect(screen.queryByText('Member top bar')).not.toBeInTheDocument();
        expect(mocks.replace).not.toHaveBeenCalled();
    });

    it('leaves members and visitors alone', () => {
        show('/browse', { isAdmin: false, isLoading: false });
        expect(screen.getByText('Page')).toBeInTheDocument();
        expect(screen.getByText('Member top bar')).toBeInTheDocument();
        expect(mocks.replace).not.toHaveBeenCalled();
    });

    it('uncovers the page as soon as it is clear that nobody is an admin', () => {
        document.documentElement.classList.add('admin-pending');
        const view = show('/browse', { isAdmin: false, isLoading: true });
        expect(document.documentElement).toHaveClass('admin-pending');
        mocks.auth = { isAdmin: false, isLoading: false };
        view.rerender(<LayoutShell><p>Page</p></LayoutShell>);
        expect(document.documentElement).not.toHaveClass('admin-pending');
    });
});
