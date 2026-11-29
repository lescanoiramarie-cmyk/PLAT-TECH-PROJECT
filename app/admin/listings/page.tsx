'use client';

import { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { Trash2, Search, Eye, CheckCheck, UserPlus, ChevronDown, Pencil, Plus, PawPrint } from 'lucide-react';
import { parseSlugId } from '@/utils/slugUtils';
import PetPreview from './PetPreview';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Pagination from '@/components/browse/Pagination';
import { BROWSE_PAGE_SIZE } from '@/lib/browse-pagination';
import PetListingForm, { type EditablePet } from '@/components/pet-listing/PetListingForm';
import { useTableChanges } from '@/hooks/useTableChanges';
import { toast } from 'sonner';

interface Listing extends EditablePet {
    created_at: string;
    slug: string | null;
    user_id: string | null;
}

interface UserProfile {
    id: string;
    display_name: string | null;
    location: string | null;
}

const statusOptions = ['available', 'urgent', 'adopted', 'pending', 'rejected', 'archived'] as const;

const statusStyles: Record<string, { bg: string; text: string; dot: string }> = {
    available: { bg: 'bg-green-50 hover:bg-green-100', text: 'text-green-700', dot: 'bg-green-500' },
    urgent: { bg: 'bg-orange-50 hover:bg-orange-100', text: 'text-orange-700', dot: 'bg-orange-500' },
    pending: { bg: 'bg-yellow-50 hover:bg-yellow-100', text: 'text-yellow-700', dot: 'bg-yellow-500' },
    adopted: { bg: 'bg-blue-50 hover:bg-blue-100', text: 'text-blue-700', dot: 'bg-blue-500' },
    rejected: { bg: 'bg-red-50 hover:bg-red-100', text: 'text-red-700', dot: 'bg-red-500' },
    archived: { bg: 'bg-gray-100 hover:bg-gray-200', text: 'text-gray-600', dot: 'bg-gray-400' },
};

function StatusDropdown({ listing, onUpdate }: { listing: Listing; onUpdate: (id: string, status: string) => void }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        if (open) document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [open]);

    const style = statusStyles[listing.status] || statusStyles.pending;

    return (
        <div ref={ref} className="relative">
            <button
                onClick={() => setOpen(!open)}
                className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg font-semibold capitalize transition-colors cursor-pointer ${style.bg} ${style.text}`}
            >
                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                {listing.status}
                <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute left-0 top-full mt-1 w-40 bg-white rounded-xl shadow-xl border border-gray-200 z-50 py-1 overflow-hidden">
                    {statusOptions.map(s => {
                        const st = statusStyles[s];
                        const isActive = s === listing.status;
                        return (
                            <button
                                key={s}
                                onClick={() => { onUpdate(listing.id, s); setOpen(false); }}
                                disabled={isActive}
                                className={`w-full text-left px-3 py-2 text-sm capitalize flex items-center gap-2 transition-colors
                                    ${isActive ? 'bg-gray-50 text-gray-400 cursor-default' : `hover:bg-gray-50 ${st.text}`}`}
                            >
                                <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                                {s}
                                {isActive && <span className="ml-auto text-xs text-gray-400">current</span>}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function ListingsPage() {
    return <Suspense fallback={null}><Listings /></Suspense>;
}

function Listings() {
    const searchParams = useSearchParams();
    const [viewing, setViewing] = useState<Listing | null>(null);
    const [listings, setListings] = useState<Listing[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const requestedStatus = searchParams.get('status') ?? '';
    const [statusFilter, setStatusFilter] = useState<string>((statusOptions as readonly string[]).includes(requestedStatus) ? requestedStatus : 'all');
    const [bulkUpdating, setBulkUpdating] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
    const [showApproveAll, setShowApproveAll] = useState(false);

    // Assign modal state
    const [assigningId, setAssigningId] = useState<string | null>(null);
    const [userSearch, setUserSearch] = useState('');
    const [userResults, setUserResults] = useState<UserProfile[]>([]);
    const [searchingUsers, setSearchingUsers] = useState(false);

    // Add / edit dialog: 'new', a listing, or closed
    const [editing, setEditing] = useState<Listing | 'new' | null>(null);

    const loadListings = useCallback(async () => {
        let query = supabase
            .from('pet_listings')
            .select('id, pet_name, breed, animal_type, age, location, description, medical_info, status, image_url, caregiver_name, mobile, created_at, slug, user_id')
            .order('created_at', { ascending: false });

        if (statusFilter !== 'all') {
            query = query.eq('status', statusFilter);
        }

        const { data } = await query;
        setListings(data || []);
        setLoading(false);
    }, [statusFilter]);

    useEffect(() => {
        setLoading(true);
        loadListings();
    }, [loadListings]);
    useTableChanges('pet_listings', loadListings);

    // Links into this page: "?new=1" adds a pet, "?pet=..." shows one
    const wantsNew = searchParams.get('new') === '1';
    useEffect(() => { if (wantsNew) setEditing('new'); }, [wantsNew]);
    const requestedPet = searchParams.get('pet');
    const openedPet = useRef<string | null>(null);
    useEffect(() => {
        if (!requestedPet || openedPet.current === requestedPet) return;
        const id = parseSlugId(requestedPet);
        const pet = id ? listings.find(listing => listing.id.startsWith(id)) : undefined;
        if (!pet) return;
        openedPet.current = requestedPet;
        setViewing(pet);
    }, [requestedPet, listings]);

    // Optimistic status update — update local state immediately, then persist
    const updateStatus = async (id: string, status: string) => {
        // Optimistic update
        setListings(prev => prev.map(l => l.id === id ? { ...l, status } : l));

        const { data, error } = await supabase
            .from('pet_listings')
            .update({ status })
            .eq('id', id)
            .select('id');

        // If failed, revert by refetching
        if (error || !data?.length) {
            console.error('Failed to update status:', error);
            toast.error('The status could not be changed.');
            await loadListings();
        }
    };

    const approveAllPending = async () => {
        setShowApproveAll(false);
        setBulkUpdating(true);
        const { error } = await supabase
            .from('pet_listings')
            .update({ status: 'available' })
            .eq('status', 'pending');
        if (error) toast.error('The listings could not be approved.');
        await loadListings();
        setBulkUpdating(false);
    };

    const deleteListing = async () => {
        if (!deleteTarget) return;
        const id = deleteTarget;
        setDeleteTarget(null);
        // Optimistic removal
        setListings(prev => prev.filter(l => l.id !== id));
        const { error } = await supabase.from('pet_listings').delete().eq('id', id);
        if (error) {
            toast.error('The listing could not be deleted.');
            await loadListings();
        }
    };

    // --- Assign user ---
    const searchUsers = async (query: string) => {
        if (query.length < 2) { setUserResults([]); return; }
        setSearchingUsers(true);
        const { data } = await supabase
            .from('profiles')
            .select('id, display_name, location')
            .ilike('display_name', `%${query}%`)
            .limit(8);
        setUserResults(data || []);
        setSearchingUsers(false);
    };

    const assignUser = async (listingId: string, userId: string) => {
        setListings(prev => prev.map(l => l.id === listingId ? { ...l, user_id: userId } : l));
        setAssigningId(null);
        setUserSearch('');
        setUserResults([]);
        const { error } = await supabase
            .from('pet_listings')
            .update({ user_id: userId })
            .eq('id', listingId);
        if (error) {
            toast.error('The listing could not be assigned.');
            await loadListings();
        }
    };

    const filteredListings = listings.filter(l => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
            l.pet_name.toLowerCase().includes(q) ||
            l.breed.toLowerCase().includes(q) ||
            l.caregiver_name.toLowerCase().includes(q) ||
            l.location.toLowerCase().includes(q)
        );
    });

    const totalPages = Math.max(1, Math.ceil(filteredListings.length / BROWSE_PAGE_SIZE));
    // Deleting the last listing of a page goes back one page
    const currentPage = Math.min(page, totalPages);
    const shownListings = filteredListings.slice((currentPage - 1) * BROWSE_PAGE_SIZE, currentPage * BROWSE_PAGE_SIZE);

    const pendingCount = listings.filter(l => l.status === 'pending').length;

    return (
        <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <h1 className="text-3xl font-heading font-bold text-playful-text">Listing Moderation</h1>

                <div className="flex flex-wrap gap-3">
                <button
                    onClick={() => setEditing('new')}
                    className="flex items-center gap-2 px-4 py-2.5 bg-playful-coral-text text-white text-sm font-semibold rounded-xl hover:bg-playful-coral-text/90 transition-colors shadow-sm"
                >
                    <Plus className="w-4 h-4" />
                    Add Pet
                </button>
                {pendingCount > 0 && (
                    <button
                        onClick={() => setShowApproveAll(true)}
                        disabled={bulkUpdating}
                        className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700 transition-colors disabled:opacity-50 shadow-sm"
                    >
                        <CheckCheck className="w-4 h-4" />
                        {bulkUpdating ? 'Approving...' : `Approve All Pending (${pendingCount})`}
                    </button>
                )}
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by name, breed, location..."
                        value={search}
                        onChange={e => { setSearch(e.target.value); setPage(1); }}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-teal/30 focus:border-playful-teal"
                    />
                </div>

                <div className="flex gap-2 flex-wrap">
                    {['all', 'available', 'urgent', 'pending', 'adopted', 'rejected', 'archived'].map(s => (
                        <button
                            key={s}
                            onClick={() => { setStatusFilter(s); setPage(1); }}
                            className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors capitalize ${statusFilter === s
                                ? 'bg-playful-teal text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-gray-500">Loading listings...</div>
            ) : (
                <div className="grid gap-4">
                    {shownListings.map(listing => (
                        <div
                            key={listing.id}
                            className="bg-white rounded-2xl shadow-soft border border-gray-100 p-4 flex flex-col sm:flex-row gap-4 items-start"
                        >
                            {/* Image — using plain img to avoid next/image loader issues in admin */}
                            <div className="w-full sm:w-24 h-24 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                                {listing.image_url ? (
                                    <img
                                        src={listing.image_url}
                                        alt={listing.pet_name}
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                                        <PawPrint aria-hidden="true" className="h-8 w-8" />
                                    </div>
                                )}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <h3 className="font-bold text-playful-text">{listing.pet_name}</h3>
                                    <StatusDropdown listing={listing} onUpdate={updateStatus} />
                                </div>
                                <p className="text-sm text-gray-500">
                                    {listing.breed} · {listing.animal_type || 'Unknown'} · {listing.location}
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                    Listed by {listing.caregiver_name}
                                    {' · '}{new Date(listing.created_at).toLocaleDateString()}
                                    {!listing.user_id && (
                                        <span className="ml-2 text-xs bg-orange-50 text-orange-600 px-1.5 py-0.5 rounded font-medium">Unassigned</span>
                                    )}
                                </p>
                            </div>

                            {/* Actions — minimal: View, Assign, Delete */}
                            <div className="flex gap-2 flex-shrink-0">
                                <button
                                    onClick={() => setViewing(listing)}
                                    aria-label={`View ${listing.pet_name}`}
                                    className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors"
                                    title="View listing"
                                >
                                    <Eye className="w-4 h-4" />
                                </button>

                                <button
                                    onClick={() => setEditing(listing)}
                                    aria-label={`Edit ${listing.pet_name}`}
                                    className="p-2 bg-playful-teal/10 text-playful-teal-text rounded-lg hover:bg-playful-teal/20 transition-colors"
                                    title="Edit listing"
                                >
                                    <Pencil className="w-4 h-4" />
                                </button>

                                {/* Assign user */}
                                {!listing.user_id && (
                                    <div className="relative">
                                        <button
                                            onClick={() => {
                                                setAssigningId(assigningId === listing.id ? null : listing.id);
                                                setUserSearch('');
                                                setUserResults([]);
                                            }}
                                            className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                                            title="Assign to user"
                                        >
                                            <UserPlus className="w-4 h-4" />
                                        </button>

                                        {assigningId === listing.id && (
                                            <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-200 z-50 p-3">
                                                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Assign to User</p>
                                                <input
                                                    type="text"
                                                    placeholder="Search by name..."
                                                    value={userSearch}
                                                    onChange={e => {
                                                        setUserSearch(e.target.value);
                                                        searchUsers(e.target.value);
                                                    }}
                                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                                                    autoFocus
                                                />
                                                <div className="mt-2 max-h-40 overflow-y-auto">
                                                    {searchingUsers && (
                                                        <p className="text-xs text-gray-400 py-2 text-center">Searching...</p>
                                                    )}
                                                    {userResults.map(u => (
                                                        <button
                                                            key={u.id}
                                                            onClick={() => assignUser(listing.id, u.id)}
                                                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 transition-colors"
                                                        >
                                                            <p className="text-sm font-medium text-gray-700">{u.display_name || 'Unnamed'}</p>
                                                            <p className="text-xs text-gray-400">{u.location || 'No location'}</p>
                                                        </button>
                                                    ))}
                                                    {userSearch.length >= 2 && !searchingUsers && userResults.length === 0 && (
                                                        <p className="text-xs text-gray-400 py-2 text-center">No users found</p>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <button
                                    onClick={() => setDeleteTarget(listing.id)}
                                    className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                                    title="Delete permanently"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}

                    {filteredListings.length === 0 && (
                        <div className="text-center py-12 text-gray-500 bg-white rounded-2xl shadow-soft">
                            {search || statusFilter !== 'all'
                                ? 'No listings match your filters.'
                                : 'No listings found.'}
                        </div>
                    )}
                </div>
            )}

            {!loading && totalPages > 1 && (
                <Pagination
                    label="Listing pages"
                    hrefFor={null}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={next => { setPage(next); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                />
            )}

            {/* Close assign dropdown on outside click */}
            {assigningId && (
                <div
                    className="fixed inset-0 z-40"
                    onClick={() => { setAssigningId(null); setUserSearch(''); setUserResults([]); }}
                />
            )}

            {viewing && <PetPreview pet={viewing} onClose={() => setViewing(null)} />}

            {editing && (
                <PetListingForm
                    key={editing === 'new' ? 'new' : editing.id}
                    pet={editing === 'new' ? undefined : editing}
                    open
                    onOpenChange={(open) => { if (!open) setEditing(null); }}
                    onSaved={() => {
                        if (editing === 'new') toast.success('The pet was added and is now up for adoption');
                        void loadListings();
                    }}
                />
            )}

            <ConfirmDialog
                isOpen={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={deleteListing}
                title="Delete Listing?"
                message="Are you sure you want to delete this listing? This cannot be undone."
                confirmLabel="Delete"
                variant="danger"
            />

            <ConfirmDialog
                isOpen={showApproveAll}
                onClose={() => setShowApproveAll(false)}
                onConfirm={approveAllPending}
                title="Approve All Pending?"
                message={`This will approve all ${pendingCount} pending listings and make them publicly visible.`}
                confirmLabel="Approve All"
                variant="default"
            />
        </div>
    );
}
