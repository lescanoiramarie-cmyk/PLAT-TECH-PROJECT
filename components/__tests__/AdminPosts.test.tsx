import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PostsPage from '@/app/admin/posts/page';

const mocks = vi.hoisted(() => ({ params: new URLSearchParams(), posts: vi.fn(), refetch: vi.fn(), moderate: vi.fn(), remove: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => mocks.params }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'admin' } }) }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));
vi.mock('@/components/community/PostCard', () => ({ TAG_LABELS: { tips: 'Tips & Advice' } }));
vi.mock('@/hooks/useAdminPosts', () => ({
    useAdminPosts: mocks.posts,
    useModeratePosts: () => ({ mutateAsync: mocks.moderate, isPending: false }),
    useDeletePosts: () => ({ mutateAsync: mocks.remove, isPending: false }),
}));

const post = (id: string, title: string, extra = {}) => ({
    id, title, slug: id, status: 'published', tags: ['tips'], content_text: '', featured_image_url: null, like_count: 0, comment_count: 0, view_count: 0,
    is_pinned: false, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', author_id: 'u1', author_name: 'Uma', ...extra,
});
const load = (data: unknown[]) => mocks.posts.mockReturnValue({ data, isLoading: false, isError: false, isFetching: false, refetch: mocks.refetch });

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => { });
    mocks.params = new URLSearchParams();
    mocks.moderate.mockResolvedValue(undefined);
    mocks.remove.mockResolvedValue(undefined);
    load([post('1', 'First'), post('2', 'Second', { status: 'draft' }), post('3', 'News', { author_id: 'admin', author_name: 'Ada', is_pinned: true })]);
});
afterEach(cleanup);

describe('post management', () => {
    it('keeps the counts of every status while one of them is shown', async () => {
        render(<PostsPage />);
        await userEvent.setup().click(screen.getByRole('button', { name: /^Draft/ }));
        expect(screen.getByRole('button', { name: /^Published/ })).toHaveTextContent('(2)');
        expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent('(3)');
        expect(screen.getByRole('link', { name: 'Second' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'First' })).not.toBeInTheDocument();
    });

    it('keeps every link inside the admin panel', () => {
        render(<PostsPage />);
        for (const link of screen.getAllByRole('link')) expect(link.getAttribute('href')).toMatch(/^\/admin\//);
        expect(screen.getByRole('link', { name: 'Write a Post' })).toHaveAttribute('href', '/admin/posts/new');
        expect(screen.getByRole('link', { name: 'Edit News' })).toHaveAttribute('href', '/admin/posts/3/edit');
    });

    it('only offers to read and delete posts of other users', () => {
        render(<PostsPage />);
        for (const title of ['First', 'Second']) {
            expect(screen.queryByRole('link', { name: `Edit ${title}` })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: `Pin ${title}` })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: new RegExp(`^Status of ${title}`) })).not.toBeInTheDocument();
            expect(screen.getByRole('link', { name: `View ${title}` })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: `Delete ${title}` })).toBeInTheDocument();
        }
    });

    it('only deletes when a post of another user is selected', async () => {
        const user = userEvent.setup();
        render(<PostsPage />);
        await user.click(screen.getByRole('checkbox', { name: 'Select First' }));
        await user.click(screen.getByRole('checkbox', { name: 'Select News' }));
        const bar = within(screen.getByRole('region', { name: 'Selected posts' }));
        expect(bar.getAllByRole('button').map((button) => button.textContent)).toEqual(['Delete', 'Clear']);
        await user.click(bar.getByRole('button', { name: 'Delete' }));
        await user.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1)!); // in the dialog
        expect(new Set(mocks.remove.mock.calls[0][0])).toEqual(new Set(['1', '3']));
    });

    it('changes the status of an own post', async () => {
        const user = userEvent.setup();
        render(<PostsPage />);
        await user.click(screen.getByRole('button', { name: /^Status of News/ }));
        await user.click(screen.getByRole('button', { name: 'Removed' }));
        expect(mocks.moderate).toHaveBeenCalledExactlyOnceWith({ ids: ['3'], changes: { status: 'removed' } });
        await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('"News" is now removed'));
    });

    it('pins and unpins own posts', async () => {
        load([post('1', 'First', { author_id: 'admin' }), post('3', 'News', { author_id: 'admin', is_pinned: true })]);
        const user = userEvent.setup();
        render(<PostsPage />);
        await user.click(screen.getByRole('button', { name: 'Pin First' }));
        await user.click(screen.getByRole('button', { name: 'Unpin News' }));
        expect(mocks.moderate.mock.calls.map(([call]) => call)).toEqual([{ ids: ['1'], changes: { is_pinned: true } }, { ids: ['3'], changes: { is_pinned: false } }]);
    });

    it('asks before deleting, and reports a failure', async () => {
        mocks.remove.mockRejectedValue(new Error('no'));
        const user = userEvent.setup();
        render(<PostsPage />);
        await user.click(screen.getByRole('button', { name: 'Delete First' }));
        expect(mocks.remove).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'Delete' }));
        expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(['1']);
        await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    });

    it('works on several own posts at once', async () => {
        load([post('1', 'First', { author_id: 'admin' }), post('2', 'Second', { author_id: 'admin' })]);
        const user = userEvent.setup();
        render(<PostsPage />);
        await user.click(screen.getByRole('checkbox', { name: 'Select First' }));
        await user.click(screen.getByRole('checkbox', { name: 'Select Second' }));
        const bar = within(screen.getByRole('region', { name: 'Selected posts' }));
        expect(bar.getByText('2 selected')).toBeInTheDocument();
        await user.click(bar.getByRole('button', { name: 'Flag' }));
        expect(new Set(mocks.moderate.mock.calls[0][0].ids)).toEqual(new Set(['1', '2']));
        await waitFor(() => expect(mocks.success).toHaveBeenCalledWith('2 posts are now flagged'));
        expect(screen.queryByRole('region', { name: 'Selected posts' })).not.toBeInTheDocument();
    });

    it('opens with the own posts of the admin when asked for', () => {
        mocks.params = new URLSearchParams({ author: 'me' });
        render(<PostsPage />);
        expect(screen.getByRole('link', { name: /News/ , description: '' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'First' })).not.toBeInTheDocument();
    });

    it('shows twenty posts per page', async () => {
        load(Array.from({ length: 25 }, (_, i) => post(String(i), `Entry ${i}`)));
        render(<PostsPage />);
        expect(screen.getAllByRole('checkbox', { name: /^Select Entry/ })).toHaveLength(20);
        await userEvent.setup().click(screen.getByRole('button', { name: 'Next page' }));
        expect(screen.getAllByRole('checkbox', { name: /^Select Entry/ })).toHaveLength(5);
    });

    it('offers a retry when the posts cannot be loaded', async () => {
        mocks.posts.mockReturnValue({ data: undefined, isLoading: false, isError: true, isFetching: false, refetch: mocks.refetch });
        render(<PostsPage />);
        await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
        expect(mocks.refetch).toHaveBeenCalled();
    });
});
