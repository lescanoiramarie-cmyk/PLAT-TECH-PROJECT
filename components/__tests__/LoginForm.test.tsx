import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LoginForm from '@/app/login/LoginForm';

const mocks = vi.hoisted(() => ({
    params: new URLSearchParams(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), auth: vi.fn(), signIn: vi.fn(), roles: vi.fn(),
}));
vi.mock('next/navigation', () => ({
    usePathname: () => '/login',
    useSearchParams: () => mocks.params,
    useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: mocks.auth }));
vi.mock('@/components/ui/Turnstile', () => ({ default: () => null }));
vi.mock('@/lib/supabase/client', () => ({
    supabase: {
        auth: { signInWithPassword: mocks.signIn },
        from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ limit: mocks.roles }) }) }) }),
    },
}));

async function signIn() {
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText('Email'), 'a@example.test');
    await user.type(screen.getByLabelText('Password'), 'secret1');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.params = new URLSearchParams();
    mocks.auth.mockReturnValue({ isAuthenticated: false, isAdmin: false, isLoading: false });
    mocks.signIn.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    mocks.roles.mockResolvedValue({ data: [] });
});
afterEach(cleanup);

describe('signing in', () => {
    it('opens the dashboard for an admin', async () => {
        mocks.roles.mockResolvedValue({ data: [{ role: 'admin' }] });
        await signIn();
        await waitFor(() => expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/admin'));
    });

    it('opens the home page for a member', async () => {
        await signIn();
        await waitFor(() => expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/'));
    });

    it('returns an admin to the page that asked for the sign-in', async () => {
        mocks.params = new URLSearchParams({ redirect: '/admin/messages?conversation=1' });
        await signIn();
        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/admin/messages?conversation=1'));
    });

    it('does not leave the page when the password is wrong', async () => {
        mocks.signIn.mockResolvedValue({ data: { user: null }, error: { message: 'Invalid login credentials' } });
        await signIn();
        expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials');
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it('sends an admin who is already signed in to the dashboard', () => {
        mocks.auth.mockReturnValue({ isAuthenticated: true, isAdmin: true, isLoading: false });
        render(<LoginForm />);
        expect(mocks.replace).toHaveBeenCalledWith('/admin');
    });

    it('waits for the roles before deciding', () => {
        mocks.auth.mockReturnValue({ isAuthenticated: true, isAdmin: false, isLoading: true });
        render(<LoginForm />);
        expect(mocks.replace).not.toHaveBeenCalled();
    });
});
