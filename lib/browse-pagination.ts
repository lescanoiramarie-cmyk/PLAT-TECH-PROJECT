/** Pets per page, on Browse and in the admin listings. Four rows of four cards. */
export const BROWSE_PAGE_SIZE = 16;

export function getBrowsePageHref(page: number): string {
    return page <= 1 ? '/browse' : `/browse/page/${page}`;
}

export function parseBrowsePage(segment: string): number | null {
    if (!/^[1-9]\d*$/.test(segment)) return null;

    const page = Number(segment);
    return Number.isSafeInteger(page) ? page : null;
}

/** The page shown by an address: 1 for /browse, 3 for /browse/page/3. */
export function getBrowsePageFromPath(pathname: string | null): number {
    const segment = /^\/browse\/page\/([^/]+)\/?$/.exec(pathname ?? '')?.[1];
    return (segment && parseBrowsePage(segment)) || 1;
}

/** Page numbers to show; null stands for a gap: 1 … 4 5 6 … 20 */
export function getPageItems(current: number, total: number): (number | null)[] {
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

    const wanted = new Set([1, total, current - 1, current, current + 1]);
    if (current <= 3) [2, 3, 4].forEach((page) => wanted.add(page));
    if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((page) => wanted.add(page));

    const pages = [...wanted].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
    return pages.flatMap((page, index) => {
        const gap = index > 0 ? page - pages[index - 1] : 1;
        // A gap of one page is shown as that page
        return gap === 1 ? [page] : gap === 2 ? [page - 1, page] : [null, page];
    });
}
