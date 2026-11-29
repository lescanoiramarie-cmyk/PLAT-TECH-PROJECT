import { describe, expect, it } from 'vitest';
import { BROWSE_PAGE_SIZE, getBrowsePageFromPath, getBrowsePageHref, getPageItems, parseBrowsePage } from '@/lib/browse-pagination';

describe('browse pagination routes', () => {
    it('uses the root route for page one and path segments for later pages', () => {
        expect(getBrowsePageHref(1)).toBe('/browse');
        expect(getBrowsePageHref(2)).toBe('/browse/page/2');
        expect(getBrowsePageHref(12)).toBe('/browse/page/12');
    });

    it('shows 16 pets per page', () => expect(BROWSE_PAGE_SIZE).toBe(16));

    it.each([['/browse', 1], ['/browse/page/3', 3], ['/browse/page/x', 1], ['/browse/page/0', 1], ['/store', 1], [null, 1]])('reads the page of %s', (path, page) => {
        expect(getBrowsePageFromPath(path)).toBe(page);
    });

    it.each([
        [1, 1, '1'], [2, 4, '1 2 3 4'], [4, 7, '1 2 3 4 5 6 7'],
        [1, 20, '1 2 3 4 … 20'], [4, 20, '1 2 3 4 5 … 20'], [10, 20, '1 … 9 10 11 … 20'], [17, 20, '1 … 16 17 18 19 20'], [20, 20, '1 … 17 18 19 20'],
    ])('page %i of %i shows %s', (current, total, expected) => {
        expect(getPageItems(current, total).map((page) => page ?? '…').join(' ')).toBe(expected);
    });

    it('rejects invalid page segments', () => {
        expect(parseBrowsePage('1')).toBe(1);
        expect(parseBrowsePage('08')).toBeNull();
        expect(parseBrowsePage('0')).toBeNull();
        expect(parseBrowsePage('-1')).toBeNull();
        expect(parseBrowsePage('not-a-page')).toBeNull();
    });
});
