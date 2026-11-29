import { describe, expect, it } from 'vitest';
import { isShopeeUrl, normalizeShopeeUrl } from '../shopee';
import { safeNextPath } from '../safe-path';

describe('Shopee links', () => {
    it.each([
        'https://shopee.ph/product/1/2', 'https://www.shopee.ph', 'https://s.shopee.ph/abc',
        'https://ph.shp.ee/abc', 'https://shope.ee/abc', 'https://shopee.sg/x', 'https://shopee.ph?x=1',
    ])('accepts %s', (url) => expect(isShopeeUrl(url)).toBe(true));

    it.each([
        '', 'http://shopee.ph/x', 'https://amazon.com/x', 'https://evilshopee.ph/x', 'https://shopee.ph.evil.com/x',
        'https://shopee.ph@evil.com/', 'https://evil.com/?u=https://shopee.ph/', 'javascript:alert(1)',
    ])('rejects %s', (url) => expect(isShopeeUrl(url)).toBe(false));

    it('repairs pasted links', () => {
        expect(normalizeShopeeUrl(' shopee.ph/x ')).toBe('https://shopee.ph/x');
        expect(normalizeShopeeUrl('http://shopee.ph/x')).toBe('https://shopee.ph/x');
        expect(normalizeShopeeUrl('https://shopee.ph/x')).toBe('https://shopee.ph/x');
    });
});

describe('redirects after signing in', () => {
    it.each(['/', '/messages?to=1', '/pet/buddy-a1b2c3d4'])('allows %s', (path) => expect(safeNextPath(path)).toBe(path));
    it.each([null, '', 'https://evil.com', '//evil.com', '/\\evil.com', '@evil.com', '/\t/evil.com', 'javascript:alert(1)'])(
        'keeps %s on this site', (path) => expect(safeNextPath(path)).toBe('/'));
});
