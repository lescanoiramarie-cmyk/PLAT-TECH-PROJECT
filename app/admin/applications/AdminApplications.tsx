'use client';

import { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import {
    ClipboardList, Eye, CheckCircle, XCircle, Home, RotateCcw, History, ChevronDown, ChevronUp, User, Phone, Briefcase, Heart, PawPrint, AlertCircle, Loader2, MessageCircle, Search, Check, X
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { useTableChanges } from '@/hooks/useTableChanges';
import { adminDbError, APPLICATION_STATUSES, DATABASE_OUTDATED, isDatabaseOutdated, isOpenApplication, PET_STATUS_LABELS, toApplicationStatus, type ApplicationStatus } from '@/lib/adoption';
import { AdoptionHistoryList, ApplicationStatusBadge } from '@/components/adoptions/AdoptionTimeline';
import type { StatusChange } from '@/hooks/useAdoptions';
import type { Tables } from '@/lib/supabase/types';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

type AdoptionApplication = Tables<'adoption_applications'> & {
    pet_listings: { pet_name: string; status: string; image_url: string | null; slug: string | null } | null;
};

type View = 'applications' | 'history';
type Filter = 'open' | 'history' | 'all' | ApplicationStatus;

// Closed applications have their own page (Adoption History in the menu).
const FILTERS: Record<View, readonly { value: Filter; label: string }[]> = {
    applications: [
        { value: 'open', label: 'Active' },
        { value: 'pending', label: 'Submitted' },
        { value: 'reviewed', label: 'Under review' },
        { value: 'approved', label: 'Confirmed' },
        { value: 'all', label: 'All' },
    ],
    history: [
        { value: 'history', label: 'All closed' },
        { value: 'completed', label: 'Completed' },
        { value: 'rejected', label: 'Not approved' },
        { value: 'cancelled', label: 'Cancelled' },
    ],
};

function matchesFilter(status: string, filter: Filter) {
    if (filter === 'all') return true;
    if (filter === 'open') return isOpenApplication(status);
    if (filter === 'history') return !isOpenApplication(status);
    return status === filter;
}

/** Actions that change the pet's status ask for confirmation first. */
const CONFIRMATIONS: Partial<Record<ApplicationStatus, { title: string; message: string; label: string; variant: 'default' | 'warning' | 'danger' }>> = {
    approved: { title: 'Confirm this adoption?', message: 'The pet is marked as adopted right away, and the other applications for this pet are closed.', label: 'Confirm', variant: 'default' },
    completed: { title: 'Complete this adoption?', message: 'Use this when the pet is already with its new family. This cannot be changed afterwards.', label: 'Complete', variant: 'default' },
    rejected: { title: 'Reject this application?', message: 'The adopter is notified. If it was already confirmed, the pet becomes available again.', label: 'Reject', variant: 'danger' },
};

export default function AdminApplications({ view }: { view: View }) {
    return <Suspense fallback={null}><ApplicationList view={view} /></Suspense>;
}

function ApplicationList({ view }: { view: View }) {
    const isHistory = view === 'history';
    const requestedId = useSearchParams().get('id');
    const [applications, setApplications] = useState<AdoptionApplication[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [filter, setFilter] = useState<Filter>(FILTERS[view][0].value);
    const [search, setSearch] = useState('');
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [notes, setNotes] = useState<Record<string, string>>({});
    const [history, setHistory] = useState<Record<string, StatusChange[]>>({});
    const [confirming, setConfirming] = useState<{ app: AdoptionApplication; status: ApplicationStatus } | null>(null);

    const fetchApplications = useCallback(async () => {
        const { data, error } = await supabase
            .from('adoption_applications')
            .select('*, pet_listings(pet_name, status, image_url, slug)')
            .order('created_at', { ascending: false });

        setLoadError(error ? adminDbError(error, 'Applications could not be loaded. Press Refresh to try again.') : null);
        if (error) console.error('Error fetching applications:', error);
        else setApplications((data ?? []) as unknown as AdoptionApplication[]);
        setLoading(false);
    }, []);

    const fetchHistory = useCallback(async (id: string) => {
        const { data, error } = await supabase
            .from('adoption_status_history')
            .select('id, status, note, created_at')
            .eq('application_id', id)
            .order('created_at', { ascending: true });
        if (error) {
            console.error('Error fetching the history:', error);
            if (isDatabaseOutdated(error)) setLoadError(DATABASE_OUTDATED);
            return; // keep what is already shown
        }
        setHistory(previous => ({ ...previous, [id]: data ?? [] }));
    }, []);

    useEffect(() => { void fetchApplications(); }, [fetchApplications]);

    // Live: new applications, cancellations and pet status changes
    const refresh = () => {
        void fetchApplications();
        if (expandedId) void fetchHistory(expandedId);
    };
    useTableChanges('adoption_applications', refresh);
    useTableChanges('pet_listings', refresh);

    const expand = useCallback((id: string | null) => {
        setExpandedId(id);
        if (id) void fetchHistory(id);
    }, [fetchHistory]);

    // Open the application named in the link of a notification
    const openedRequest = useRef<string | null>(null);
    useEffect(() => {
        if (!requestedId || openedRequest.current === requestedId || !applications.some(app => app.id === requestedId)) return;
        openedRequest.current = requestedId;
        setFilter('all'); // also finds applications that are closed by now
        setSearch('');
        expand(requestedId);
        requestAnimationFrame(() => document.getElementById(`application-${requestedId}`)?.scrollIntoView({ block: 'center' }));
    }, [requestedId, applications, expand]);

    const updateStatus = async (app: AdoptionApplication, status: ApplicationStatus) => {
        setConfirming(null);
        setUpdatingId(app.id);
        const { data, error } = await supabase
            .from('adoption_applications')
            .update({ status, admin_note: notes[app.id]?.trim() || null })
            .eq('id', app.id)
            .select('id')
            .maybeSingle();

        if (error) {
            console.error('Failed to update application:', error);
            toast.error(adminDbError(error, 'The application could not be updated. Please try again.'));
        } else if (!data) {
            // Row-Level Security changed nothing
            toast.error('The application could not be updated. Sign in again with an admin account.');
        } else {
            toast.success(`${app.full_name}: ${APPLICATION_STATUSES[status].label}`);
            setNotes(previous => ({ ...previous, [app.id]: '' }));
        }
        await Promise.all([fetchApplications(), fetchHistory(app.id)]);
        setUpdatingId(null);
    };

    const requestStatus = (app: AdoptionApplication, status: ApplicationStatus) => {
        if (CONFIRMATIONS[status]) setConfirming({ app, status });
        else void updateStatus(app, status);
    };

    const petName = (app: AdoptionApplication) => app.pet_listings?.pet_name ?? app.pet_name ?? 'Removed listing';
    const query = search.trim().toLowerCase();
    const shown = applications.filter(app => matchesFilter(app.status, filter)
        && (!query || app.full_name.toLowerCase().includes(query) || petName(app).toLowerCase().includes(query)));
    const pendingCount = applications.filter(a => a.status === 'pending').length;

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-playful-coral" />
            </div>
        );
    }

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-heading font-bold text-playful-text flex items-center gap-2">
                        {isHistory ? <History className="w-6 h-6 text-playful-coral" /> : <ClipboardList className="w-6 h-6 text-playful-coral" />}
                        {isHistory ? 'Adoption History' : 'Adoption Applications'}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        {isHistory
                            ? `${applications.filter(a => !isOpenApplication(a.status)).length} closed · ${applications.filter(a => a.status === 'completed').length} completed`
                            : `${applications.length} total · ${pendingCount} pending review`}
                    </p>
                </div>
                <button
                    onClick={fetchApplications}
                    className="text-sm text-playful-teal hover:text-playful-teal/80 font-medium"
                >
                    Refresh
                </button>
            </div>

            {/* Filters */}
            <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
                <div className="relative w-full max-w-sm">
                    <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="search"
                        aria-label="Search applications"
                        placeholder="Search by adopter or pet..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-playful-teal/30 focus:border-playful-teal"
                    />
                </div>
                <div className="flex flex-wrap gap-2">
                    {FILTERS[view].map(({ value, label }) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={filter === value}
                            onClick={() => setFilter(value)}
                            className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors ${filter === value
                                ? 'bg-playful-teal text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                        >
                            {label} ({applications.filter(app => matchesFilter(app.status, value)).length})
                        </button>
                    ))}
                </div>
            </div>

            {loadError && (
                <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</div>
            )}

            {loadError && applications.length === 0 ? null : shown.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl shadow-soft border border-gray-100">
                    <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 font-medium">
                        {applications.length === 0 ? 'No adoption applications yet' : isHistory ? 'No closed adoptions yet' : 'No applications match this filter'}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {shown.map((app) => {
                        const status = toApplicationStatus(app.status);
                        const closed = status === 'completed' || status === 'cancelled';
                        const petStatus = app.pet_listings ? PET_STATUS_LABELS[app.pet_listings.status] : null;
                        return (
                        <div
                            key={app.id}
                            id={`application-${app.id}`}
                            className="bg-white rounded-2xl shadow-soft border border-gray-100 overflow-hidden transition-all"
                        >
                            {/* Summary row */}
                            <button
                                onClick={() => expand(expandedId === app.id ? null : app.id)}
                                aria-expanded={expandedId === app.id}
                                className="w-full flex items-center gap-4 p-4 hover:bg-gray-50/50 transition-colors text-left"
                            >
                                <div className="w-10 h-10 rounded-full bg-playful-coral/10 flex items-center justify-center flex-shrink-0">
                                    <User className="w-5 h-5 text-playful-coral" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-playful-text truncate">{app.full_name}</span>
                                        <ApplicationStatusBadge status={status} />
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-1">
                                        <span className="flex items-center gap-1">
                                            <PawPrint className="w-3 h-3" /> {petName(app)}
                                        </span>
                                        {petStatus && <span className={`rounded-full px-2 py-0.5 font-semibold ${petStatus.badge}`}>Pet: {petStatus.label}</span>}
                                        <span>
                                            {formatDistanceToNow(new Date(app.created_at), { addSuffix: true })}
                                        </span>
                                    </div>
                                </div>
                                {expandedId === app.id ? (
                                    <ChevronUp className="w-5 h-5 text-gray-400 flex-shrink-0" />
                                ) : (
                                    <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
                                )}
                            </button>

                            {/* Expanded details */}
                            {expandedId === app.id && (
                                <div className="border-t border-gray-100 px-4 py-4 bg-gray-50/30">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                                        <div className="flex items-center gap-2">
                                            <Phone className="w-4 h-4 text-gray-400" />
                                            <span className="text-gray-600">{app.mobile_number || 'N/A'}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <User className="w-4 h-4 text-gray-400" />
                                            <span className="text-gray-600">{app.gender || 'N/A'} · Age: {app.age || 'N/A'}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Briefcase className="w-4 h-4 text-gray-400" />
                                            <span className="text-gray-600">{app.occupation || 'N/A'} · {app.financial_status || 'N/A'}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <PawPrint className="w-4 h-4 text-gray-400" />
                                            <span className="text-gray-600">Experience: {app.pet_experience || 'N/A'}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Heart className="w-4 h-4 text-gray-400" />
                                            <span className="text-gray-600">Family: {app.family_approval || 'N/A'}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4 text-gray-400" />
                                            <span className="flex flex-wrap items-center gap-1 text-gray-600">
                                                Terms: <Agreed value={app.agreed_terms} /> · Responsibility: <Agreed value={app.agreed_responsibility} />
                                            </span>
                                        </div>
                                    </div>

                                    {app.adoption_reason && (
                                        <div className="mt-3 p-3 bg-white rounded-xl border border-gray-100">
                                            <p className="text-xs font-bold text-gray-500 mb-1">Reason for Adoption</p>
                                            <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{app.adoption_reason}</p>
                                        </div>
                                    )}

                                    {!closed && (
                                        <div className="mt-4">
                                            <label htmlFor={`note-${app.id}`} className="mb-1 block text-xs font-bold text-gray-500">Note to the adopter (optional, sent with the next status change)</label>
                                            <textarea
                                                id={`note-${app.id}`}
                                                rows={2}
                                                maxLength={500}
                                                value={notes[app.id] ?? ''}
                                                onChange={e => setNotes(previous => ({ ...previous, [app.id]: e.target.value }))}
                                                className="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-playful-teal/30 focus:border-playful-teal"
                                                placeholder="e.g. Please visit us on Saturday at 10 AM to meet the pet."
                                            />
                                        </div>
                                    )}

                                    {/* Action buttons */}
                                    <div className="flex flex-wrap items-center gap-2 mt-4">
                                        {(status === 'pending' || status === 'rejected') && (
                                            <ActionButton onClick={() => requestStatus(app, 'reviewed')} disabled={!!updatingId} className="bg-blue-600 hover:bg-blue-700">
                                                <Eye className="w-3.5 h-3.5" /> {status === 'rejected' ? 'Review again' : 'Start review'}
                                            </ActionButton>
                                        )}
                                        {(status === 'pending' || status === 'reviewed') && (
                                            <ActionButton onClick={() => requestStatus(app, 'approved')} disabled={!!updatingId || !app.pet_listings} className="bg-green-600 hover:bg-green-700">
                                                <CheckCircle className="w-3.5 h-3.5" /> Confirm adoption
                                            </ActionButton>
                                        )}
                                        {status === 'approved' && (
                                            <>
                                                <ActionButton onClick={() => requestStatus(app, 'completed')} disabled={!!updatingId} className="bg-emerald-700 hover:bg-emerald-800">
                                                    <Home className="w-3.5 h-3.5" /> Mark as completed
                                                </ActionButton>
                                                <ActionButton onClick={() => requestStatus(app, 'reviewed')} disabled={!!updatingId} className="bg-gray-600 hover:bg-gray-700">
                                                    <RotateCcw className="w-3.5 h-3.5" /> Undo confirmation
                                                </ActionButton>
                                            </>
                                        )}
                                        {isOpenApplication(status) && (
                                            <ActionButton onClick={() => requestStatus(app, 'rejected')} disabled={!!updatingId} className="bg-red-600 hover:bg-red-700">
                                                <XCircle className="w-3.5 h-3.5" /> Reject
                                            </ActionButton>
                                        )}
                                        {app.user_id && (
                                            <Link href={`/admin/messages?to=${app.user_id}`} className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-playful-teal-text bg-playful-teal/10 hover:bg-playful-teal/20 transition-colors">
                                                <MessageCircle className="w-3.5 h-3.5" /> Message adopter
                                            </Link>
                                        )}
                                        {updatingId === app.id && <Loader2 aria-label="Saving" className="w-4 h-4 animate-spin text-gray-400" />}
                                    </div>

                                    <div className="mt-5 border-t border-gray-100 pt-4">
                                        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-400">History</p>
                                        <AdoptionHistoryList history={history[app.id] ?? []} />
                                    </div>
                                </div>
                            )}
                        </div>
                        );
                    })}
                </div>
            )}

            <ConfirmDialog
                isOpen={!!confirming}
                onClose={() => setConfirming(null)}
                onConfirm={() => confirming && updateStatus(confirming.app, confirming.status)}
                title={confirming ? CONFIRMATIONS[confirming.status]?.title ?? '' : ''}
                message={confirming ? `${confirming.app.full_name} · ${petName(confirming.app)}. ${CONFIRMATIONS[confirming.status]?.message}` : ''}
                confirmLabel={confirming ? CONFIRMATIONS[confirming.status]?.label : ''}
                variant={confirming ? CONFIRMATIONS[confirming.status]?.variant : 'default'}
            />
        </div>
    );
}

function Agreed({ value }: { value: boolean }) {
    return value
        ? <Check role="img" aria-label="agreed" className="h-4 w-4 text-green-600" strokeWidth={3} />
        : <X role="img" aria-label="not agreed" className="h-4 w-4 text-red-600" strokeWidth={3} />;
}

function ActionButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return <button type="button" className={`flex items-center gap-1.5 px-4 py-2 text-white rounded-full text-xs font-bold transition-colors disabled:opacity-50 ${className}`} {...props} />;
}
