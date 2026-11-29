import { Check } from 'lucide-react';
import { format } from 'date-fns';
import { APPLICATION_STATUSES, APPLICATION_STEPS, toApplicationStatus } from '@/lib/adoption';
import type { StatusChange } from '@/hooks/useAdoptions';

/** Horizontal progress bar: Submitted > Under review > Confirmed > Completed */
export function AdoptionProgress({ status }: { status: string }) {
    const current = APPLICATION_STEPS.indexOf(toApplicationStatus(status));
    return (
        <ol aria-label="Adoption progress" className="grid grid-cols-4">
            {APPLICATION_STEPS.map((step, index) => {
                const done = index < current || status === 'completed';
                const active = index === current && !done;
                return (
                    <li key={step} aria-current={active ? 'step' : undefined} className="relative flex flex-col items-center gap-2 text-center">
                        {index > 0 && (
                            <span aria-hidden="true" className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${index <= current ? 'bg-playful-teal' : 'bg-gray-200'}`} />
                        )}
                        <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-playful-teal text-white' : active ? 'bg-playful-coral text-white ring-4 ring-playful-coral/20' : 'bg-gray-200 text-gray-500'}`}>
                            {done ? <Check aria-hidden="true" className="h-4 w-4" /> : index + 1}
                        </span>
                        <span className={`text-xs sm:text-sm ${active || done ? 'font-bold text-playful-text' : 'text-gray-500'}`}>
                            {APPLICATION_STATUSES[step].label}
                            {done && <span className="sr-only"> (done)</span>}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

/** Every status change with its date and the admin's note. */
export function AdoptionHistoryList({ history }: { history: StatusChange[] }) {
    if (history.length === 0) return <p className="text-sm text-gray-500">No updates recorded yet.</p>;
    return (
        <ol className="space-y-4 border-l-2 border-gray-200 pl-5">
            {[...history].reverse().map((change, index) => {
                const { label } = APPLICATION_STATUSES[toApplicationStatus(change.status)];
                return (
                    <li key={change.id} className="relative">
                        <span aria-hidden="true" className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${index === 0 ? 'bg-playful-coral' : 'bg-gray-300'}`} />
                        <p className="text-sm font-bold text-playful-text">{label}</p>
                        <time dateTime={change.created_at} className="text-xs text-gray-500">{format(new Date(change.created_at), 'MMM d, yyyy, h:mm a')}</time>
                        {change.note && <p className="mt-1 whitespace-pre-wrap break-words rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">{change.note}</p>}
                    </li>
                );
            })}
        </ol>
    );
}

export function ApplicationStatusBadge({ status }: { status: string }) {
    const { label, badge } = APPLICATION_STATUSES[toApplicationStatus(status)];
    return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-bold ${badge}`}>{label}</span>;
}
