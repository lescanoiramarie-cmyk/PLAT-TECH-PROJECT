import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isAmazonUrl } from '@/lib/amazon';
import { useProducts } from '../useProducts';

const result = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({
    supabase: { from: () => ({ select: () => ({ eq: () => ({ order: () => ({ order: result }) }) }) }) },
}));

function load() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return renderHook(() => useProducts(), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
beforeEach(() => vi.clearAllMocks());

describe('store products', () => {
    it('shows the thirteen starting Amazon products while the table does not exist', async () => {
        result.mockResolvedValue({ data: null, error: { code: 'PGRST205' } });
        const { result: hook } = load();
        await waitFor(() => expect(hook.current.data).toHaveLength(13));
        expect(hook.current.data!.every((product) => isAmazonUrl(product.amazon_url))).toBe(true);
        expect(new Set(hook.current.data!.map((product) => product.id)).size).toBe(13);
    });

    it('respects an empty store', async () => {
        result.mockResolvedValue({ data: [], error: null });
        const { result: hook } = load();
        await waitFor(() => expect(hook.current.isSuccess).toBe(true));
        expect(hook.current.data).toEqual([]);
    });

    it('reports other errors', async () => {
        result.mockResolvedValue({ data: null, error: { code: '500' } });
        const { result: hook } = load();
        await waitFor(() => expect(hook.current.isError).toBe(true));
    });
});
