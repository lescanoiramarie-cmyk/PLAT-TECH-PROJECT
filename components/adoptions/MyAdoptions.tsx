'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, History, ListChecks, MessageCircle, PawPrint, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useCancelApplication, useMyAdoptions, type MyAdoption } from '@/hooks/useAdoptions';
import { APPLICATION_STATUSES, isOpenApplication, readableDbError, toApplicationStatus } from '@/lib/adoption';
import { generatePetSlug } from '@/utils/slugUtils';
import { AdoptionHistoryList, AdoptionProgress, ApplicationStatusBadge } from '@/components/adoptions/AdoptionTimeline';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PawprintLoader from '@/components/ui/PawprintLoader';
import PrimaryButton from '@/components/ui/PrimaryButton';

const TABS = [
    { view: 'status', href: '/my-adoptions', label: 'Adoption status', icon: ListChecks },
    { view: 'history', href: '/my-adoptions/history', label: 'Adoption history', icon: History },
] as const;

export default function MyAdoptions({ view }: { view: 'status' | 'history' }) {
    const { isAuthenticated, isLoading: authLoading } = useAuth();
    const { data: adoptions = [], isLoading, isError, refetch } = useMyAdoptions();
    const cancel = useCancelApplication();
    const [cancelTarget, setCancelTarget] = useState<MyAdoption | null>(null);

    if (authLoading || (isAuthenticated && isLoading)) {
        return <PawprintLoader fullScreen size="lg" message="Loading your adoptions..." />;
    }

    const path = view === 'status' ? '/my-adoptions' : '/my-adoptions/history';
    if (!isAuthenticated) {
        return (
            <div className="mx-auto flex min-h-[70vh] max-w-lg items-center px-4 py-12">
                <section className="w-full rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-soft">
                    <PawPrint aria-hidden="true" className="mx-auto mb-4 h-9 w-9 text-playful-coral-text" />
                    <h1 className="font-heading text-2xl font-bold text-playful-text">Sign in to see your adoptions</h1>
                    <p className="mt-3 text-sm leading-relaxed text-gray-600">Follow the progress of your applications and look back at your adoption history.</p>
                    <Link href={`/login?redirect=${encodeURIComponent(path)}`} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-playful-coral-text px-6 text-sm font-semibold text-white">Sign In</Link>
                </section>
            </div>
        );
    }

    const open = adoptions.filter((item) => isOpenApplication(item.status));
    const closed = adoptions.filter((item) => !isOpenApplication(item.status));
    const shown = view === 'status' ? open : closed;

    const confirmCancel = async () => {
        if (!cancelTarget) return;
        try {
            await cancel.mutateAsync(cancelTarget.id);
            toast.success(`Your application for ${cancelTarget.pet_name ?? 'this pet'} was cancelled.`);
        } catch (error) {
            toast.error(readableDbError(error, 'The application could not be cancelled. Please try again.'));
        }
        setCancelTarget(null);
    };

    return (
        <div className="min-h-screen bg-playful-cream px-4 pb-16 pt-6 lg:pt-8">
            <div className="mx-auto max-w-4xl">
                <h1 className="font-heading text-3xl font-black text-playful-text md:text-4xl">My Adoptions</h1>
                <p className="mt-1 font-medium text-gray-600">
                    {view === 'status' ? 'Follow the progress of your adoption applications.' : 'Your completed, cancelled and closed applications.'}
                </p>

                <nav aria-label="My adoptions" className="mt-5 inline-flex max-w-full gap-1 rounded-full border border-gray-100 bg-white p-1.5 shadow-soft">
                    {TABS.map((tab) => (
                        <Link
                            key={tab.view}
                            href={tab.href}
                            aria-current={view === tab.view ? 'page' : undefined}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm ${view === tab.view ? 'bg-playful-coral-text text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                        >
                            <tab.icon aria-hidden="true" className="hidden h-4 w-4 shrink-0 sm:block" />
                            {tab.label} <span className="tabular-nums">({tab.view === 'status' ? open.length : closed.length})</span>
                        </Link>
                    ))}
                </nav>

                {isError ? (
                    <div role="alert" className="mt-6 rounded-2xl bg-white p-10 text-center shadow-soft">
                        <p className="text-gray-600">Your adoptions could not be loaded.</p>
                        <button type="button" onClick={() => refetch()} className="mt-3 min-h-11 font-semibold text-playful-teal-text underline">Try again</button>
                    </div>
                ) : shown.length === 0 ? (
                    <div className="mt-6 rounded-[2rem] bg-white p-10 text-center shadow-soft">
                        <PawPrint aria-hidden="true" className="mx-auto mb-4 h-14 w-14 text-gray-300" />
                        <h2 className="font-heading text-2xl font-bold text-playful-text">{view === 'status' ? 'No active applications' : 'No adoption history yet'}</h2>
                        <p className="mx-auto mb-6 mt-2 max-w-md text-gray-600">
                            {view === 'status' ? 'Find a pet you like and send an adoption application. You can follow it here.' : 'Applications appear here after they are completed, cancelled or closed.'}
                        </p>
                        <Link href="/browse"><PrimaryButton>Browse Pets</PrimaryButton></Link>
                    </div>
                ) : (
                    <ul className="mt-6 space-y-5">
                        {shown.map((item) => (
                            <li key={item.id}>
                                <AdoptionCard adoption={item} view={view} onCancel={() => setCancelTarget(item)} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <ConfirmDialog
                isOpen={!!cancelTarget}
                onClose={() => setCancelTarget(null)}
                onConfirm={confirmCancel}
                title="Cancel this application?"
                message={`Your application to adopt ${cancelTarget?.pet_name ?? 'this pet'} will be withdrawn. You can apply again while the pet is available.`}
                confirmLabel="Yes, cancel"
                cancelLabel="Keep it"
                variant="warning"
                loading={cancel.isPending}
            />
        </div>
    );
}

function AdoptionCard({ adoption, view, onCancel }: { adoption: MyAdoption; view: 'status' | 'history'; onCancel: () => void }) {
    const [showUpdates, setShowUpdates] = useState(false);
    const status = toApplicationStatus(adoption.status);
    const name = adoption.pet_name ?? 'Removed listing';
    const petHref = adoption.pet_listing_id && adoption.pet_name ? `/pet/${generatePetSlug(adoption.pet_name, adoption.pet_listing_id)}` : null;
    const note = status === 'cancelled' ? null : adoption.admin_note;
    const updatesId = `updates-${adoption.id}`;

    return (
        <article aria-label={`Adoption of ${name}`} className="rounded-[1.5rem] border border-gray-100 bg-white p-5 shadow-soft sm:p-6">
            <div className="flex items-start gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-playful-cream">
                    {adoption.pet_image_url
                        ? <img src={adoption.pet_image_url} alt={name} className="h-full w-full object-cover" />
                        : <span className="flex h-full items-center justify-center"><PawPrint aria-hidden="true" className="h-8 w-8 text-gray-300" /></span>}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words font-heading text-xl font-bold text-playful-text">
                            {petHref ? <Link href={petHref} className="hover:underline">{name}</Link> : name}
                        </h2>
                        <ApplicationStatusBadge status={status} />
                    </div>
                    {adoption.pet_breed && <p className="text-sm text-gray-600">{adoption.pet_breed}</p>}
                    <p className="mt-1 text-xs text-gray-500">
                        Applied {format(new Date(adoption.created_at), 'MMM d, yyyy')} · Updated {format(new Date(adoption.status_changed_at), 'MMM d, yyyy')}
                    </p>
                </div>
            </div>

            {view === 'status' && <div className="mt-6"><AdoptionProgress status={status} /></div>}
            <p className="mt-5 text-sm text-gray-600">{APPLICATION_STATUSES[status].description}</p>
            {note && (
                <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-playful-cream px-4 py-3 text-sm text-gray-700">
                    <span className="font-bold">Note from the admin:</span> {note}
                </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
                <button
                    type="button"
                    onClick={() => setShowUpdates((value) => !value)}
                    aria-expanded={showUpdates}
                    aria-controls={updatesId}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-playful-teal-text hover:bg-gray-50"
                >
                    {showUpdates ? <ChevronUp aria-hidden="true" className="h-4 w-4" /> : <ChevronDown aria-hidden="true" className="h-4 w-4" />}
                    {showUpdates ? 'Hide updates' : `All updates (${adoption.history.length})`}
                </button>
                <Link
                    href={`/messages?support=1&about=${encodeURIComponent(name)}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                    <MessageCircle aria-hidden="true" className="h-4 w-4" /> Message the admin
                </Link>
                {isOpenApplication(status) && (
                    <button type="button" onClick={onCancel} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-red-600 hover:bg-red-50">
                        <XCircle aria-hidden="true" className="h-4 w-4" /> Cancel application
                    </button>
                )}
            </div>
            <div id={updatesId} hidden={!showUpdates} className="mt-4">
                <AdoptionHistoryList history={adoption.history} />
            </div>
        </article>
    );
}
