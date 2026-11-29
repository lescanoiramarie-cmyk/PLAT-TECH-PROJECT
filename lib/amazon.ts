/** Every product in the store must link to Amazon. The database has the same rule. */

const AMAZON_LINK = /^https:\/\/([a-z0-9-]+\.)*(amazon\.(com|ca|com\.mx|com\.br|co\.uk|ie|de|fr|it|es|nl|se|pl|com\.be|com\.tr|ae|sa|eg|co\.za|in|co\.jp|sg|com\.au)|amzn\.(to|asia|eu|com)|a\.co|link\.amazon)([/?]|$)/i;

/** Accepts amazon.com and the other Amazon countries, plus Amazon's share links. */
export function isAmazonUrl(value: string): boolean {
    return value.length <= 2048 && AMAZON_LINK.test(value);
}

/** Tidy a pasted link: "amazon.com/x" and "http://amazon.com/x" become https. */
export function normalizeAmazonUrl(value: string): string {
    const text = value.trim();
    if (/^https:\/\//i.test(text)) return text;
    return `https://${text.replace(/^http:\/\//i, '')}`;
}

export const PRODUCT_CATEGORIES = [
    { value: 'food', label: 'Food' },
    { value: 'brand', label: 'Brand selection' },
    { value: 'care', label: 'Play & care' },
] as const;

export const PRODUCT_PET_TYPES = [
    { value: 'all', label: 'All pets' },
    { value: 'cat', label: 'Cats' },
    { value: 'dog', label: 'Dogs' },
] as const;

export function categoryLabel(value: string): string {
    return PRODUCT_CATEGORIES.find((category) => category.value === value)?.label ?? value;
}

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export function formatPrice(price: number): string {
    return peso.format(price);
}
