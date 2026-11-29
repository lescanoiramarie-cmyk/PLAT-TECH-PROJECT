import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A decorative icon behind a piece of text, as large as the text itself. */
export default function InlineIcon({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
    return <Icon aria-hidden="true" className={cn('ml-[0.35em] inline-block h-[0.9em] w-[0.9em] shrink-0 align-[-0.1em]', className)} />;
}
