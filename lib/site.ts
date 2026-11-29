export const SITE_NAME = 'Pawdoption';
// Set at build time in next.config.mjs (the Render address, or NEXT_PUBLIC_SITE_URL).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
export const SITE_DESCRIPTION = 'Find rescue pets for adoption, share pet-care stories, and connect with caregivers and animal lovers on Pawdoption.';
// Optional public address. Without it, contact links open the support chat.
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
export const SUPPORT_PATH = '/messages?support=1';
// Change when this public copy is substantively reviewed, never on every build.
export const PUBLIC_CONTENT_REVIEWED = '2026-11-08';
export const PUBLIC_CONTENT_REVIEWED_LABEL = '8 November 2026';
// Add Pawdoption's own pages here; they appear in the footer and on the Contact page.
export const OFFICIAL_SOCIALS: readonly { name: 'Facebook' | 'Instagram' | 'LinkedIn'; url: string }[] = [];

export function serializeJsonLd(value: unknown): string {
    return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
    return {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem', position: index + 1, name: item.name,
            item: `${SITE_URL}${item.path}`,
        })),
    };
}
