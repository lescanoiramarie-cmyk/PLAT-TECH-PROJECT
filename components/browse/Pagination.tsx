import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { getBrowsePageHref, getPageItems } from '@/lib/browse-pagination';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    /** Change the page without leaving it, so that search and filters are kept. */
    onPageChange?: (page: number) => void;
    /** Address of each page; null for lists whose pages have no address of their own */
    hrefFor?: ((page: number) => string) | null;
    label?: string;
}

const Pagination = ({ currentPage, totalPages, onPageChange, hrefFor = getBrowsePageHref, label = 'Browse pets pages' }: PaginationProps) => {
    const goTo = (page: number) => (event: React.MouseEvent) => {
        // Let the browser handle "open in a new tab".
        if (!onPageChange || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        onPageChange(page);
    };

    const item = (page: number, content: React.ReactNode, className: string, props: { rel?: string; 'aria-label'?: string; 'aria-current'?: 'page' }) => {
        const { rel, ...aria } = props;
        return hrefFor
            ? <Link href={hrefFor(page)} onClick={goTo(page)} rel={rel} className={className} {...aria}>{content}</Link>
            : <button type="button" onClick={() => onPageChange?.(page)} className={className} {...aria}>{content}</button>;
    };
    const arrowClass = 'flex h-11 w-11 items-center justify-center rounded-full text-playful-text';
    const arrow = (page: number, rel: 'prev' | 'next', name: string, icon: React.ReactNode) => page >= 1 && page <= totalPages
        ? item(page, icon, `${arrowClass} transition-colors hover:bg-playful-cream`, { rel, 'aria-label': name })
        : <span aria-disabled="true" className={`${arrowClass} opacity-50`}>{icon}</span>;

    return (
        <nav aria-label={label} className="flex flex-wrap justify-center items-center gap-2 mt-12">
            {arrow(currentPage - 1, 'prev', 'Previous page of pets', <ChevronLeft aria-hidden="true" className="w-6 h-6" />)}

            {getPageItems(currentPage, totalPages).map((page, index) => (
                <React.Fragment key={page ?? `gap-${index}`}>
                    {page === null
                        ? <span aria-hidden="true" className="px-1 text-gray-400">…</span>
                        : item(
                            page,
                            page,
                            `flex h-11 min-w-11 items-center justify-center rounded-full font-bold transition-[background-color,box-shadow,transform] duration-200 ${currentPage === page
                                ? 'bg-playful-coral text-white shadow-md scale-110'
                                : 'bg-white text-gray-600 hover:bg-playful-cream'
                                }`,
                            { 'aria-current': currentPage === page ? 'page' : undefined },
                        )}
                </React.Fragment>
            ))}

            {arrow(currentPage + 1, 'next', 'Next page of pets', <ChevronRight aria-hidden="true" className="w-6 h-6" />)}
        </nav>
    );
};

export default Pagination;
