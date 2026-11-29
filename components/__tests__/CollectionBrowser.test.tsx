import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CollectionBrowser from '@/views/essentials/CollectionBrowser';

const mocks = vi.hoisted(() => ({ products: vi.fn(), refetch: vi.fn() }));
vi.mock('@/lib/tracking', () => ({ trackProductClick: vi.fn() }));
vi.mock('@/hooks/useProducts', () => ({ useProducts: mocks.products }));

const product = (id: string, name: string, pet_type: string, extra = {}) => ({
    id, name, pet_type, description: 'Nice', category: 'food', price: null, image_url: null,
    shopee_url: `https://shopee.ph/search?keyword=${id}`, is_active: true, sort_order: 1, ...extra,
});

beforeEach(() => {
    mocks.products.mockReturnValue({
        data: [
            product('1', 'Cat food', 'cat'),
            product('2', 'Dog food', 'dog', { price: 250 }),
            product('3', 'Pet shampoo', 'all'),
            product('4', 'Not Shopee', 'cat', { shopee_url: 'https://example.com/x' }),
        ],
        isLoading: false, isError: false, refetch: mocks.refetch,
    });
});
afterEach(cleanup);

describe('Shopee store', () => {
    it('shows only products that link to Shopee', () => {
        render(<CollectionBrowser />);
        const panel = within(screen.getByRole('tabpanel'));
        expect(panel.getAllByRole('link')).toHaveLength(3);
        const food = panel.getByRole('link', { name: 'Shop cat food on Shopee (opens in a new tab)' });
        expect(food).toHaveAttribute('href', 'https://shopee.ph/search?keyword=1');
        expect(food).toHaveAttribute('rel', 'noopener noreferrer');
        expect(panel.getByText(/250\.00/)).toBeInTheDocument();
        expect(screen.queryByText('Not Shopee')).not.toBeInTheDocument();
    });

    it('filters by pet and keeps products for all pets', async () => {
        const user = userEvent.setup();
        render(<CollectionBrowser />);
        await user.click(screen.getByRole('tab', { name: 'Dogs' }));
        const panel = within(screen.getByRole('tabpanel'));
        expect(panel.getAllByRole('link')).toHaveLength(2);
        expect(panel.queryByRole('link', { name: /cat food/ })).not.toBeInTheDocument();
    });

    it('offers a retry when the products cannot be loaded', async () => {
        mocks.products.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: mocks.refetch });
        render(<CollectionBrowser />);
        await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
        expect(mocks.refetch).toHaveBeenCalled();
    });
});
