import type { Product } from '@/hooks/useProducts';

/**
 * The store's starting products, the same rows that supabase_setup.sql adds. They
 * are shown only while the products table does not exist yet, so that the store
 * works before the database is updated. Afterwards Admin > Products is in charge.
 *
 * The links are plain Amazon searches without an affiliate tag.
 */
const STARTING_PRODUCTS: readonly [id: string, name: string, description: string, category: string, petType: string, search: string][] = [
    ['cat-food-dry', 'Cat dry food', 'Complete everyday kibble for kittens and adult cats.', 'food', 'cat', 'cat dry food'],
    ['dog-food-dry', 'Dog dry food', 'Everyday kibble for puppies and adult dogs.', 'food', 'dog', 'dog dry food'],
    ['cat-food-wet', 'Cat wet food', 'Pouches and cans for extra moisture and flavor.', 'food', 'cat', 'cat wet food'],
    ['dog-food-wet', 'Dog wet food', 'Soft meals and toppers for picky eaters.', 'food', 'dog', 'dog wet food'],
    ['cat-friskies', 'Friskies', 'Browse Friskies cat food on Amazon.', 'brand', 'cat', 'friskies cat food'],
    ['cat-whiskas', 'Whiskas', 'Browse Whiskas cat food on Amazon.', 'brand', 'cat', 'whiskas cat food'],
    ['cat-sheba', 'Sheba', 'Browse Sheba cat food on Amazon.', 'brand', 'cat', 'sheba cat food'],
    ['dog-pedigree', 'Pedigree', 'Browse Pedigree dog food on Amazon.', 'brand', 'dog', 'pedigree dog food'],
    ['dog-royal-canin', 'Royal Canin', 'Browse Royal Canin dog food on Amazon.', 'brand', 'dog', 'royal canin dog food'],
    ['cat-toys', 'Cat toys', 'For chasing, pouncing and play.', 'care', 'cat', 'cat toys'],
    ['cat-accessories', 'Cat accessories', 'Collars, beds and everyday extras for your cat.', 'care', 'cat', 'cat accessories'],
    ['cat-spot-on', 'Cat spot-on care', 'Flea and tick spot-on products. Ask your vet first.', 'care', 'cat', 'cat spot on flea tick'],
    ['cat-fountain', 'Cat water fountain', 'Fresh, flowing water that encourages drinking.', 'care', 'cat', 'cat water fountain'],
];

export const AMAZON_COLLECTIONS: readonly Product[] = STARTING_PRODUCTS.map(([id, name, description, category, petType, search], index) => ({
    id,
    name,
    description,
    category,
    pet_type: petType,
    price: null,
    image_url: `/images/store/${id}.webp`,
    amazon_url: `https://www.amazon.com/s?k=${search.replaceAll(' ', '+')}`,
    is_active: true,
    sort_order: (index + 1) * 10,
    created_by: null,
    created_at: '2026-11-01T00:00:00Z',
    updated_at: '2026-11-01T00:00:00Z',
}));
