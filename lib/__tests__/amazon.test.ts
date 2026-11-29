import { describe, expect, it } from 'vitest';
import { isAmazonUrl, normalizeAmazonUrl } from '../amazon';

describe('Amazon links', () => {
    it.each([
        'https://www.amazon.com/dp/B000', 'https://amazon.com', 'https://www.amazon.com/s?k=cat+toys',
        'https://www.amazon.sg/x', 'https://amzn.to/abc', 'https://amzn.asia/d/abc', 'https://a.co/d/abc', 'https://amazon.com?x=1',
    ])('accepts %s', (url) => expect(isAmazonUrl(url)).toBe(true));

    it.each([
        '', 'http://amazon.com/x', 'https://shopee.ph/x', 'https://evilamazon.com/x', 'https://amazon.com.evil.com/x',
        'https://amazon.com@evil.com/', 'https://evil.com/?u=https://amazon.com/', 'javascript:alert(1)',
    ])('rejects %s', (url) => expect(isAmazonUrl(url)).toBe(false));

    it('tidies pasted links', () => {
        expect(normalizeAmazonUrl(' amazon.com/x ')).toBe('https://amazon.com/x');
        expect(normalizeAmazonUrl('http://amazon.com/x')).toBe('https://amazon.com/x');
        expect(normalizeAmazonUrl('https://amazon.com/x')).toBe('https://amazon.com/x');
    });
});
