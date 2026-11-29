import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminMessagesPage from '@/app/admin/messages/page';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const mocks = vi.hoisted(() => ({ eq: vi.fn(), or: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: '11111111-1111-4111-8111-111111111111' }, profile: null }) }));
vi.mock('@/hooks/useTableChanges', () => ({ useTableChanges: vi.fn() }));
vi.mock('@/hooks/useMessages', () => ({ SUPPORT_NAME: 'AmPawn Support', useMarkAsRead: () => vi.fn() }));
vi.mock('@/lib/supabase/client', () => {
    const support = { id: 'c1', is_support: true, participant_ids: ['u1'], last_message: 'Is Luna friendly?', last_message_at: null, pet_listing_id: null };
    const order = () => Promise.resolve({ data: [support], error: null });
    return {
        supabase: {
            from: (table: string) => table === 'conversations'
                ? { select: () => ({ eq: (...a: unknown[]) => { mocks.eq(...a); return { or: (...b: unknown[]) => { mocks.or(...b); return { order }; } }; } }) }
                : { select: () => ({ in: async () => ({ data: table === 'profiles' ? [{ id: 'u1', display_name: 'Uma' }] : [], error: null }) }) },
        },
    };
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('admin messages', () => {
    it('asks only for support chats and the admin\'s own chats', async () => {
        render(<AdminMessagesPage />);
        expect(await screen.findByText('Uma (to admins)')).toBeInTheDocument();
        expect(mocks.or).toHaveBeenCalledWith(`is_support.eq.true,participant_ids.cs.{${ADMIN}}`);
        expect(mocks.eq).toHaveBeenCalledWith('is_group_chat', false);
        expect(screen.getByText(/Private chats between members are not shown here/)).toBeInTheDocument();
        expect(screen.queryByText('MONITORING')).not.toBeInTheDocument();
    });
});
