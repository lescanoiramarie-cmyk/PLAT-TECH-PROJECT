import type { LucideIcon } from 'lucide-react';

/** A number with an icon, for example the likes of a post. */
export default function PostStat({ icon: Icon, label, value, className }: { icon: LucideIcon; label: string; value: number; className?: string }) {
    return (
        <span title={label} className="inline-flex items-center gap-1">
            <Icon aria-hidden="true" className={`h-[1.1em] w-[1.1em] ${className ?? ''}`} />
            <span className="sr-only">{label}: </span>{value}
        </span>
    );
}
