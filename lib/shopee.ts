/** Every product in the store must link to Shopee. The database has the same rule. */

const SHOPEE_LINK = /^https:\/\/([a-z0-9-]+\.)*(shopee\.(ph|sg|vn|tw|cl|co\.id|co\.th|com\.my|com\.br|com\.mx|com\.co)|shope\.ee|shp\.ee)([/?]|$)/i;

/** Accepts shopee.ph and the other Shopee countries, plus Shopee's share links. */
export function isShopeeUrl(value: string): boolean {
    return value.length <= 2048 && SHOPEE_LINK.test(value);
}

/** Tidy a pasted link: "shopee.ph/x" and "http://shopee.ph/x" become https. */
export function normalizeShopeeUrl(value: string): string {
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
