'use client';

import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { ArrowUpRight, ShieldCheck, ShoppingBag } from 'lucide-react';
import { trackProductClick } from '@/lib/tracking';
import { useProducts, type Product } from '@/hooks/useProducts';
import { categoryLabel, formatPrice, isShopeeUrl } from '@/lib/shopee';
import styles from './CollectionBrowser.module.css';

type ShopFilter = 'all' | 'cat' | 'dog';
const filters = [{ value: 'all', label: 'All' }, { value: 'cat', label: 'Cats' }, { value: 'dog', label: 'Dogs' }] as const;

function matches(product: Product, filter: ShopFilter) {
    return filter === 'all' || product.pet_type === filter || product.pet_type === 'all';
}

function ProductCard({ product }: { product: Product }) {
    const pet = product.pet_type === 'cat' ? 'Cat' : product.pet_type === 'dog' ? 'Dog' : 'All pets';
    return (
        <a
            href={product.shopee_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Shop ${product.name.toLowerCase()} on Shopee (opens in a new tab)`}
            onClick={() => trackProductClick(product)}
            className={styles.card}
        >
            <div className={styles.media}>
                <img
                    src={product.image_url || '/placeholder.svg'}
                    alt=""
                    width={600}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className={styles.photo}
                />
                <span className={styles.petBadge}>{pet}</span>
            </div>
            <div className={styles.cardBody}>
                <span className={styles.category}>{categoryLabel(product.category)}</span>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                {product.price !== null && <strong>{formatPrice(product.price)}</strong>}
                <span className={styles.cardAction}>
                    Shop on Shopee <ArrowUpRight aria-hidden="true" size={16} strokeWidth={1.6} />
                </span>
            </div>
        </a>
    );
}

export default function CollectionBrowser({ defaultPet = 'all' }: { defaultPet?: ShopFilter }) {
    const [filter, setFilter] = useState<ShopFilter>(defaultPet);
    const { data, isLoading, isError, refetch } = useProducts();
    const products = (data ?? []).filter((product) => isShopeeUrl(product.shopee_url));

    return (
        <div className={styles.browser}>
            <div className={styles.disclosure}>
                <ShoppingBag aria-hidden="true" size={17} strokeWidth={1.5} />
                <p><span>Shopee products</span> All products open on Shopee, where you can check the price and order.</p>
            </div>
            {isLoading ? (
                <p role="status" className="py-16 text-center text-sm text-gray-500">Loading products…</p>
            ) : isError ? (
                <div role="alert" className="py-16 text-center text-sm text-gray-600">
                    <p>The products could not be loaded.</p>
                    <button type="button" onClick={() => refetch()} className="mt-2 min-h-11 font-semibold text-playful-teal-text underline">Try again</button>
                </div>
            ) : (
                <Tabs.Root value={filter} onValueChange={value => setFilter(value as ShopFilter)}>
                    <div className={styles.toolbar}>
                        <Tabs.List className={styles.tabs} aria-label="Shop by pet">
                            {filters.map(({ value, label }) => (
                                <Tabs.Trigger key={value} value={value} className={styles.tab} aria-label={label}>
                                    {label}
                                    <span aria-hidden="true">{products.filter(product => matches(product, value)).length}</span>
                                </Tabs.Trigger>
                            ))}
                        </Tabs.List>
                    </div>
                    {filters.map(({ value, label }) => {
                        const shown = products.filter(product => matches(product, value));
                        return (
                            <Tabs.Content key={value} value={value} className={styles.panel}>
                                <h2 className="sr-only">{label === 'All' ? 'All pet essentials' : `${label} essentials`}</h2>
                                {shown.length === 0 ? (
                                    <p className="py-16 text-center text-sm text-gray-500">No products here yet.</p>
                                ) : (
                                    <div className={styles.productGrid}>
                                        {shown.map(product => <ProductCard key={product.id} product={product} />)}
                                    </div>
                                )}
                            </Tabs.Content>
                        );
                    })}
                </Tabs.Root>
            )}

            <div className={styles.affiliateNoticeCard}>
                <div className={styles.noticeIcon}>
                    <ShieldCheck aria-hidden="true" size={22} strokeWidth={1.75} />
                </div>
                <div className={styles.noticeBody}>
                    <h3 className={styles.noticeTitle}>Brand & Store Notice</h3>
                    <p>
                        <strong>Brand Ownership:</strong> Product images, brand names, and logos displayed on this page (such as Whiskas®, Sheba®, Pedigree®, Royal Canin®, Friskies®, and others) belong to their respective copyright and trademark owners. They are displayed strictly for product identification and reference. Pawdoption is not the manufacturer, distributor, or official representative of these brands.
                    </p>
                    <p>
                        <strong>Orders on Shopee:</strong> Every product opens on Shopee. Prices, orders, payments, and delivery are handled there by Shopee and its sellers. Pawdoption is an independent adoption community and does not sell these products.
                    </p>
                </div>
            </div>
        </div>
    );
}
