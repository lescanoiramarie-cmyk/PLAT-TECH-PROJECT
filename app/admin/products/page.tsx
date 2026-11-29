'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Eye, EyeOff, Loader2, Pencil, Plus, Search, ShoppingBag, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAllProducts, type Product } from '@/hooks/useProducts';
import { resizeAndConvertToWebP } from '@/lib/imageUtils';
import { categoryLabel, formatPrice, isAmazonUrl, normalizeAmazonUrl, PRODUCT_CATEGORIES, PRODUCT_PET_TYPES } from '@/lib/amazon';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-playful-text focus:outline-none focus:ring-2 focus:ring-playful-teal/30 focus:border-playful-teal';
const labelClass = 'mb-1 block text-sm font-semibold text-gray-700';

export default function AdminProductsPage() {
    const queryClient = useQueryClient();
    const { data: products = [], isLoading, isError, refetch } = useAllProducts();
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState<Product | 'new' | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const refresh = () => queryClient.invalidateQueries({ queryKey: ['products'] });

    const query = search.trim().toLowerCase();
    const shown = products.filter((product) => !query
        || product.name.toLowerCase().includes(query)
        || product.description?.toLowerCase().includes(query)
        || categoryLabel(product.category).toLowerCase().includes(query));

    const toggleActive = async (product: Product) => {
        setBusyId(product.id);
        const { error } = await supabase.from('products').update({ is_active: !product.is_active }).eq('id', product.id);
        if (error) toast.error('The product could not be changed.');
        else toast.success(product.is_active ? `"${product.name}" is now hidden` : `"${product.name}" is now in the store`);
        await refresh();
        setBusyId(null);
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setBusyId(deleteTarget.id);
        const { error } = await supabase.from('products').delete().eq('id', deleteTarget.id);
        if (error) toast.error('The product could not be deleted.');
        else toast.success(`"${deleteTarget.name}" was deleted`);
        setDeleteTarget(null);
        await refresh();
        setBusyId(null);
    };

    return (
        <div>
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-heading font-bold text-playful-text">Products</h1>
                    <p className="mt-1 text-gray-500">Everything in the store links to Amazon</p>
                </div>
                <button
                    type="button"
                    onClick={() => setEditing('new')}
                    className="inline-flex w-fit items-center gap-2 rounded-xl bg-playful-coral-text px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-playful-coral-text/90"
                >
                    <Plus className="h-4 w-4" /> Add Product
                </button>
            </div>

            <div className="relative mb-6 max-w-md">
                <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                    type="search"
                    aria-label="Search products"
                    placeholder="Search products..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className={`${inputClass} pl-10`}
                />
            </div>

            {isLoading ? (
                <p role="status" className="py-12 text-center text-gray-500">Loading products...</p>
            ) : isError ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <p>The products could not be loaded. Run supabase_setup.sql if you have not done so yet.</p>
                    <button type="button" onClick={() => refetch()} className="mt-2 min-h-11 font-medium underline">Try again</button>
                </div>
            ) : shown.length === 0 ? (
                <div className="rounded-2xl bg-white py-14 text-center text-gray-500 shadow-soft">
                    <ShoppingBag aria-hidden="true" className="mx-auto mb-3 h-10 w-10 text-gray-300" />
                    {query ? 'No products match your search.' : 'No products yet.'}
                </div>
            ) : (
                <ul className="grid gap-4">
                    {shown.map((product) => (
                        <li key={product.id} className="flex flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-soft sm:flex-row sm:items-center">
                            <img src={product.image_url || '/placeholder.svg'} alt="" className="h-24 w-full shrink-0 rounded-xl bg-gray-100 object-cover sm:w-24" />
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="font-bold text-playful-text">{product.name}</h2>
                                    <span className="rounded-lg bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{categoryLabel(product.category)}</span>
                                    <span className="rounded-lg bg-playful-teal/10 px-2 py-0.5 text-xs font-medium text-playful-teal-text">{PRODUCT_PET_TYPES.find((type) => type.value === product.pet_type)?.label}</span>
                                    {!product.is_active && <span className="rounded-lg bg-yellow-100 px-2 py-0.5 text-xs font-semibold text-yellow-800">Hidden</span>}
                                </div>
                                {product.description && <p className="mt-1 line-clamp-2 text-sm text-gray-500">{product.description}</p>}
                                <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs">
                                    {product.price !== null && <span className="font-bold text-playful-text">{formatPrice(product.price)}</span>}
                                    <a href={product.amazon_url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 text-playful-coral-text hover:underline">
                                        <span className="max-w-[16rem] truncate">{product.amazon_url.replace(/^https:\/\//, '')}</span>
                                        <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0" />
                                    </a>
                                </p>
                            </div>
                            <div className="flex shrink-0 gap-2">
                                <button type="button" onClick={() => toggleActive(product)} disabled={busyId === product.id} title={product.is_active ? 'Hide from store' : 'Show in store'} aria-label={`${product.is_active ? 'Hide' : 'Show'} ${product.name}`} className="rounded-lg bg-gray-100 p-2 text-gray-600 transition-colors hover:bg-gray-200 disabled:opacity-50">
                                    {product.is_active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                                </button>
                                <button type="button" onClick={() => setEditing(product)} title="Edit" aria-label={`Edit ${product.name}`} className="rounded-lg bg-playful-teal/10 p-2 text-playful-teal-text transition-colors hover:bg-playful-teal/20">
                                    <Pencil className="h-4 w-4" />
                                </button>
                                <button type="button" onClick={() => setDeleteTarget(product)} disabled={busyId === product.id} title="Delete" aria-label={`Delete ${product.name}`} className="rounded-lg bg-red-50 p-2 text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50">
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {editing && (
                <ProductDialog
                    key={editing === 'new' ? 'new' : editing.id}
                    product={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                    onSaved={refresh}
                />
            )}

            <ConfirmDialog
                isOpen={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleDelete}
                title="Delete this product?"
                message={`"${deleteTarget?.name}" will be removed from the store. This cannot be undone.`}
                confirmLabel="Delete"
                variant="danger"
                loading={!!busyId}
            />
        </div>
    );
}

function ProductDialog({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => Promise<void> }) {
    const { user } = useAuth();
    const [form, setForm] = useState({
        name: product?.name ?? '',
        description: product?.description ?? '',
        category: product?.category ?? 'food',
        pet_type: product?.pet_type ?? 'all',
        price: product?.price?.toString() ?? '',
        image_url: product?.image_url ?? '',
        amazon_url: product?.amazon_url ?? '',
        is_active: product?.is_active ?? true,
        sort_order: String(product?.sort_order ?? 100),
    });
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const set = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm((previous) => ({ ...previous, [field]: event.target.value }));

    const handleImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setUploading(true);
        setError('');
        try {
            const blob = await resizeAndConvertToWebP(file, 900, 0.85);
            const path = `${crypto.randomUUID()}.webp`;
            const { error: uploadError } = await supabase.storage.from('product-images').upload(path, blob, { contentType: 'image/webp' });
            if (uploadError) throw uploadError;
            const { data } = supabase.storage.from('product-images').getPublicUrl(path);
            setForm((previous) => ({ ...previous, image_url: data.publicUrl }));
        } catch (uploadError) {
            console.error('Product image upload failed:', uploadError);
            setError('The photo could not be uploaded. Try again, or paste an image link instead.');
        } finally {
            setUploading(false);
        }
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        const name = form.name.trim();
        const amazonUrl = normalizeAmazonUrl(form.amazon_url);
        const price = form.price.trim() === '' ? null : Number(form.price);
        const sortOrder = Number(form.sort_order);
        const image = form.image_url.trim();

        if (!name) return setError('Please enter a product name.');
        if (!isAmazonUrl(amazonUrl)) return setError('The link must be an Amazon link, for example https://www.amazon.com/... or https://amzn.to/...');
        if (price !== null && (!Number.isFinite(price) || price < 0)) return setError('Please enter a valid price, or leave it empty.');
        if (!Number.isInteger(sortOrder)) return setError('The display order must be a whole number.');
        if (image && !/^(https?:\/\/|\/(?!\/))/.test(image)) return setError('The image link must start with https:// or be a file of this site.');

        setError('');
        setSaving(true);
        const row = {
            name,
            description: form.description.trim() || null,
            category: form.category,
            pet_type: form.pet_type,
            price,
            image_url: image || null,
            amazon_url: amazonUrl,
            is_active: form.is_active,
            sort_order: sortOrder,
        };
        const { error: saveError } = product
            ? await supabase.from('products').update(row).eq('id', product.id).select('id').single()
            : await supabase.from('products').insert({ ...row, created_by: user?.id ?? null }).select('id').single();
        setSaving(false);

        if (saveError) {
            console.error('Failed to save product:', saveError);
            setError('The product could not be saved. Please check the details and try again.');
            return;
        }
        toast.success(product ? `"${name}" was updated` : `"${name}" was added to the store`);
        await onSaved();
        onClose();
    };

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-[560px]">
                <DialogHeader>
                    <DialogTitle className="font-heading text-2xl font-bold text-playful-text">{product ? 'Edit product' : 'Add product'}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <div>
                        <label htmlFor="product-name" className={labelClass}>Product name *</label>
                        <input id="product-name" value={form.name} onChange={set('name')} maxLength={120} required className={inputClass} />
                    </div>
                    <div>
                        <label htmlFor="product-link" className={labelClass}>Amazon link *</label>
                        <input id="product-link" type="url" value={form.amazon_url} onChange={set('amazon_url')} placeholder="https://www.amazon.com/..." maxLength={2048} required className={inputClass} />
                        <p className="mt-1 text-xs text-gray-500">On Amazon, open the product, press Share, and copy the link. Only Amazon links are accepted.</p>
                    </div>
                    <div>
                        <label htmlFor="product-description" className={labelClass}>Description</label>
                        <textarea id="product-description" value={form.description} onChange={set('description')} maxLength={500} rows={3} className={`${inputClass} resize-none`} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="product-category" className={labelClass}>Category</label>
                            <select id="product-category" value={form.category} onChange={set('category')} className={inputClass}>
                                {PRODUCT_CATEGORIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="product-pet" className={labelClass}>For</label>
                            <select id="product-pet" value={form.pet_type} onChange={set('pet_type')} className={inputClass}>
                                {PRODUCT_PET_TYPES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="product-price" className={labelClass}>Price (₱, optional)</label>
                            <input id="product-price" type="number" inputMode="decimal" min={0} step="0.01" value={form.price} onChange={set('price')} className={inputClass} />
                        </div>
                        <div>
                            <label htmlFor="product-order" className={labelClass}>Display order</label>
                            <input id="product-order" type="number" step={1} value={form.sort_order} onChange={set('sort_order')} className={inputClass} />
                        </div>
                    </div>
                    <div>
                        <span className={labelClass}>Photo</span>
                        <div className="flex items-center gap-3">
                            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                                <img src={form.image_url || '/placeholder.svg'} alt="Product preview" className="h-full w-full object-cover" />
                                {form.image_url && (
                                    <button type="button" onClick={() => setForm((previous) => ({ ...previous, image_url: '' }))} aria-label="Remove photo" className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-500 shadow">
                                        <X className="h-3 w-3" />
                                    </button>
                                )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-2">
                                <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-gray-100 px-3 text-sm font-semibold text-gray-700 focus-within:ring-2 focus-within:ring-playful-teal hover:bg-gray-200">
                                    {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                                    {uploading ? 'Uploading...' : 'Upload photo'}
                                    <input type="file" accept="image/*" onChange={handleImage} disabled={uploading} className="sr-only" />
                                </label>
                                <input aria-label="Image link" value={form.image_url} onChange={set('image_url')} placeholder="or paste an image link" maxLength={2048} className={inputClass} />
                            </div>
                        </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                        <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((previous) => ({ ...previous, is_active: event.target.checked }))} className="h-4 w-4 rounded border-gray-300" />
                        Show in the store
                    </label>

                    {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

                    <div className="flex justify-end gap-3">
                        <button type="button" onClick={onClose} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
                        <button type="submit" disabled={saving || uploading} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-playful-coral-text px-5 text-sm font-semibold text-white hover:bg-playful-coral-text/90 disabled:opacity-50">
                            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                            {product ? 'Save changes' : 'Add product'}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
