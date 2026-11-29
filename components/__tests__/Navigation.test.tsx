import { useState, type ComponentProps } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppSidebar from '../AppSidebar';
import BottomNav from '../BottomNav';
import TopBar from '../TopBar';

const mocks = vi.hoisted(() => ({
  pathname: vi.fn(),
  auth: vi.fn(),
  unread: vi.fn(),
  from: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: mocks.pathname }));
vi.mock('next/link', () => ({
  default: ({ prefetch: _prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} />
  ),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: mocks.auth }));
vi.mock('@/components/notifications/NotificationBell', () => ({ default: () => <button type="button">Notifications</button> }));
vi.mock('@/hooks/useMessages', () => ({ useUnreadCount: mocks.unread }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { from: mocks.from } }));

const signedInAuth = {
  user: { id: 'user-1', email: 'alex@example.com' },
  profile: { display_name: 'Alex', username: 'alex' },
  isAuthenticated: true,
  isAdmin: true,
  signOut: mocks.signOut,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname.mockReturnValue('/');
  mocks.auth.mockReturnValue({
    user: null,
    profile: null,
    isAuthenticated: false,
    isAdmin: false,
    signOut: mocks.signOut,
  });
  mocks.unread.mockReturnValue({ data: 0 });
  mocks.signOut.mockResolvedValue(undefined);
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('mobile navigation', () => {
  it('keeps the six destinations named and keyboard reachable', async () => {
    const user = userEvent.setup();
    render(<BottomNav />);

    const navigation = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    const destinations = [
      ['Home', '/'],
      ['Explore', '/explore'],
      ['Browse', '/browse'],
      ['Store', '/store'],
      ['Chat', '/messages'],
      ['Login', '/login'],
    ];

    expect(navigation.getAllByRole('link')).toHaveLength(6);
    for (const [name, href] of destinations) {
      const link = navigation.getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      await user.tab();
      expect(link).toHaveFocus();
    }
    expect(navigation.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    ['/explore', 'Explore'],
    ['/browse', 'Browse'],
    ['/pet/buddy-123', 'Browse'],
    ['/messages/conversation-1', 'Chat'],
    ['/profile', 'Login'],
    ['/login', 'Login'],
  ])('identifies the current destination on %s', (pathname, name) => {
    mocks.pathname.mockReturnValue(pathname);
    render(<BottomNav />);

    const navigation = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(navigation.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    expect(navigation.getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });

  it('keeps the signed-in profile destination and a clear accessible label', () => {
    mocks.auth.mockReturnValue(signedInAuth);
    mocks.pathname.mockReturnValue('/user/alex');
    render(<BottomNav />);

    expect(screen.getByRole('link', { name: 'Me' })).toHaveAttribute('href', '/user/alex');
    expect(screen.getByRole('link', { name: 'Me' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: 'Login' })).not.toBeInTheDocument();
  });

  it('offers the adoption history to signed-in members only', () => {
    const { unmount } = render(<BottomNav />);
    expect(screen.queryByRole('link', { name: 'History' })).not.toBeInTheDocument();
    unmount();

    mocks.auth.mockReturnValue(signedInAuth);
    mocks.pathname.mockReturnValue('/my-adoptions/history');
    render(<BottomNav />);
    const navigation = within(screen.getByRole('navigation', { name: 'Mobile navigation' }));
    expect(navigation.getAllByRole('link')).toHaveLength(7);
    expect(navigation.getByRole('link', { name: 'History' })).toHaveAttribute('href', '/my-adoptions/history');
    expect(navigation.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page');
    expect(navigation.getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });
});

describe('desktop navigation', () => {
  it('preserves accessible names, unread counts and current state through keyboard collapse', async () => {
    const user = userEvent.setup();
    mocks.pathname.mockReturnValue('/messages/conversation-1');
    mocks.unread.mockReturnValue({ data: 123 });

    function CollapsibleSidebar() {
      const [collapsed, setCollapsed] = useState(false);
      return <AppSidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed(!collapsed)} />;
    }

    render(<CollapsibleSidebar />);
    expect(screen.getByText('99+')).toBeInTheDocument();
    const collapse = screen.getByRole('button', { name: 'Collapse sidebar' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    collapse.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false');
    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }));
    expect(navigation.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(navigation.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '/explore');
    expect(navigation.getByRole('link', { name: 'Browse Pets' })).toHaveAttribute('href', '/browse');
    expect(navigation.getByRole('link', { name: 'Messages 123 unread messages' })).toHaveAttribute('href', '/messages');
    expect(navigation.getByRole('link', { name: 'Messages 123 unread messages' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login');
    expect(screen.queryByText('99+')).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it.each([false, true])('keeps navigation, an icon theme switch, profile and logout when collapsed=%s', async (collapsed) => {
    const user = userEvent.setup();
    mocks.auth.mockReturnValue(signedInAuth);
    render(<AppSidebar collapsed={collapsed} onToggleCollapse={vi.fn()} />);
    expect(screen.queryByRole('navigation', { name: 'Feed topics' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch to dark mode' }).textContent).toBe(collapsed ? '' : 'Dark mode');
    expect(screen.queryByRole('link', { name: 'Create community' })).not.toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'My Adoptions' })).toHaveAttribute('href', '/my-adoptions');
    expect(screen.getByRole('link', { name: "View Alex's profile" })).toHaveAttribute('href', '/user/alex');
    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
});

describe('adoption history in the sidebar', () => {
  it('is its own entry and is the only one marked on its page', () => {
    mocks.auth.mockReturnValue(signedInAuth);
    mocks.pathname.mockReturnValue('/my-adoptions/history');
    render(<AppSidebar collapsed={false} onToggleCollapse={vi.fn()} />);
    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }));
    expect(navigation.getByRole('link', { name: 'Adoption History' })).toHaveAttribute('aria-current', 'page');
    expect(navigation.getByRole('link', { name: 'My Adoptions' })).not.toHaveAttribute('aria-current');
  });

  it('is hidden from visitors', () => {
    render(<AppSidebar collapsed={false} onToggleCollapse={vi.fn()} />);
    expect(screen.queryByRole('link', { name: 'Adoption History' })).not.toBeInTheDocument();
  });
});

describe('mobile top bar', () => {
  it.each([
    ['/explore', 'Explore'],
    ['/browse', 'Browse Pets'],
    ['/messages', 'Messages'],
    ['/user/alex', 'Profile'],
    ['/profile', 'Profile'],
    ['/pet/buddy-123', 'Meet Buddy'],
    ['/login', 'Login'],
    ['/community', 'Community'],
    ['/about', 'About'],
    ['/store', 'Store'],
    ['/welcome', 'Welcome'],
    ['/list-pet', 'List a Pet'],
    ['/my-adoptions', 'My Adoptions'],
    ['/my-adoptions/history', 'History'],
    ['/signup', 'Sign Up'],
  ])('shows the %s route context as %s beside the accessible home link', (pathname, label) => {
    mocks.pathname.mockReturnValue(pathname);
    render(<TopBar />);

    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'AmPawn home' })).toHaveAttribute('href', '/');
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
