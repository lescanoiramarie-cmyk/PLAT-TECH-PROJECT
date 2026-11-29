import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminApplications from '@/app/admin/applications/AdminApplications';
import { DATABASE_OUTDATED } from '@/lib/adoption';

const mocks = vi.hoisted(() => ({ list: vi.fn(), history: vi.fn(), update: vi.fn(), result: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/hooks/useTableChanges', () => ({ useTableChanges: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));
vi.mock('@/lib/supabase/client', () => ({
    supabase: {
        from: (table: string) => table === 'adoption_status_history'
            ? { select: () => ({ eq: () => ({ order: mocks.history }) }) }
            : {
                select: () => ({ order: mocks.list }),
                update: (row: unknown) => { mocks.update(row); return { eq: () => ({ select: () => ({ maybeSingle: mocks.result }) }) }; },
            },
    },
}));

const app = (id: string, full_name: string, status: string) => ({
    id, full_name, status, user_id: 'u', pet_name: 'Luna', created_at: '2026-11-01T00:00:00Z', agreed_terms: true, agreed_responsibility: true,
    pet_listings: { pet_name: 'Luna', status: 'available', image_url: null, slug: null },
});

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => { });
    mocks.list.mockResolvedValue({ data: [app('1', 'Open Olive', 'pending'), app('2', 'Done Dan', 'completed'), app('3', 'Cancelled Cara', 'cancelled')], error: null });
    mocks.history.mockResolvedValue({ data: [{ id: 'h1', status: 'pending', note: null, created_at: '2026-11-01T00:00:00Z' }], error: null });
    mocks.result.mockResolvedValue({ data: { id: '1' }, error: null });
});
afterEach(cleanup);

async function startReview() {
    const user = userEvent.setup();
    render(<AdminApplications view="applications" />);
    await user.click(await screen.findByRole('button', { name: /Open Olive/ }));
    await user.type(screen.getByLabelText(/Note to the adopter/), 'See you Saturday');
    await user.click(screen.getByRole('button', { name: 'Start review' }));
}

describe('adoption applications', () => {
    it('shows open applications, and closed ones on the history page', async () => {
        const { unmount } = render(<AdminApplications view="applications" />);
        expect(await screen.findByText('Open Olive')).toBeInTheDocument();
        expect(screen.queryByText('Done Dan')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /History/ })).not.toBeInTheDocument();
        unmount();

        render(<AdminApplications view="history" />);
        expect(await screen.findByRole('heading', { name: 'Adoption History' })).toBeInTheDocument();
        expect(screen.getByText('Done Dan')).toBeInTheDocument();
        expect(screen.getByText('Cancelled Cara')).toBeInTheDocument();
        expect(screen.queryByText('Open Olive')).not.toBeInTheDocument();
        await userEvent.setup().click(screen.getByRole('button', { name: /^Completed/ }));
        expect(screen.queryByText('Cancelled Cara')).not.toBeInTheDocument();
    });

    it('saves the new status with the note, then reloads the list and the history', async () => {
        await startReview();
        await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('Open Olive: Under review'));
        expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ status: 'reviewed', admin_note: 'See you Saturday' });
        expect(mocks.list).toHaveBeenCalledTimes(2);
        expect(mocks.history).toHaveBeenCalledTimes(2);
        expect(mocks.error).not.toHaveBeenCalled();
    });

    it('asks before confirming an adoption', async () => {
        const user = userEvent.setup();
        render(<AdminApplications view="applications" />);
        await user.click(await screen.findByRole('button', { name: /Open Olive/ }));
        await user.click(screen.getByRole('button', { name: 'Confirm adoption' }));
        expect(mocks.update).not.toHaveBeenCalled();
        const dialogTitle = screen.getByText('Confirm this adoption?');
        await user.click(within(dialogTitle.closest('div')!.parentElement!).getByRole('button', { name: 'Confirm' }));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ status: 'approved', admin_note: null }));
    });

    it('says that the database must be updated when a column is missing', async () => {
        mocks.result.mockResolvedValue({ data: null, error: { code: 'PGRST204', message: "Could not find the 'admin_note' column" } });
        await startReview();
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(DATABASE_OUTDATED));
    });

    it('says so when Row-Level Security changed nothing', async () => {
        mocks.result.mockResolvedValue({ data: null, error: null });
        await startReview();
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('admin account')));
    });
});
