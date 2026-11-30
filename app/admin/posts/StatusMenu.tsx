'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { POST_STATUSES, POST_STATUS_INFO, toPostStatus, type PostStatus } from '@/lib/posts';

/** The status of a post, and the menu that changes it. Without `onChange` it only shows the status. */
export default function StatusMenu({ status, title, disabled, onChange }: { status: string; title: string; disabled?: boolean; onChange?: (status: PostStatus) => void }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const current = toPostStatus(status);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    if (!onChange) {
        return (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${POST_STATUS_INFO[current].badge}`}>
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${POST_STATUS_INFO[current].dot}`} />
                {POST_STATUS_INFO[current].label}
            </span>
        );
    }

    return (
        <div ref={ref} className="relative inline-block text-left">
            <button
                type="button"
                disabled={disabled}
                aria-expanded={open}
                aria-label={`Status of ${title}: ${POST_STATUS_INFO[current].label}. Change`}
                onClick={() => setOpen((value) => !value)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold disabled:opacity-50 ${POST_STATUS_INFO[current].badge}`}
            >
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${POST_STATUS_INFO[current].dot}`} />
                {POST_STATUS_INFO[current].label}
                <ChevronDown aria-hidden="true" className="h-3 w-3" />
            </button>
            {open && (
                <div className="absolute right-0 top-full z-20 mt-1 min-w-[140px] rounded-xl border border-gray-200 bg-white py-1 shadow-lg lg:left-0 lg:right-auto">
                    {POST_STATUSES.map((value) => (
                        <button
                            key={value}
                            type="button"
                            disabled={value === current}
                            onClick={() => { setOpen(false); onChange(value); }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:text-gray-400"
                        >
                            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${POST_STATUS_INFO[value].dot}`} />
                            {POST_STATUS_INFO[value].label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
