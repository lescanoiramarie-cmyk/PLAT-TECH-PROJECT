import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import { Pet } from '@/types/pet.types';
import type { Tables } from '@/lib/supabase/types';
import { fetchPetBySlug } from '@/lib/supabase/pet-queries';
import { ADOPTABLE_PET_STATUSES } from '@/lib/adoption';

type PetListingRow = Tables<'pet_listings'>;

/** Pet fields returned by GET /api/pets (phone number and owner id are not included) */
type ApiPet = Omit<PetListingRow, 'mobile' | 'user_id'>;

/** Transform raw Supabase row into Pet with UI convenience fields */
const transformPet = (raw: ApiPet & Partial<PetListingRow>): Pet => ({
  ...raw,
  mobile: raw.mobile ?? '',
  name: raw.pet_name,
  type: raw.animal_type ?? undefined,
  age: raw.age || 'Unknown',
  urgent: raw.status === 'urgent',
  image: raw.image_url ?? undefined,
});

/** Fetch adoptable pets from our REST API, with a timeout to prevent hangs */
const fetchPets = async (): Promise<Pet[]> => {
  // Timeout guard: if fetch takes >15s, abort
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`/api/pets?status=${ADOPTABLE_PET_STATUSES.join(',')}`, { signal: controller.signal });
    const body: { data?: ApiPet[]; error?: string } | null = await response.json().catch(() => null);

    if (!response.ok || !body?.data) {
      throw new Error(body?.error || 'Unable to load pets. Please try again.');
    }
    return body.data.map(transformPet);
  } finally {
    clearTimeout(timeout);
  }
};

/** Fetch a single pet by matching an ID prefix (slug-based lookup) */
const fetchPetByIdPrefix = async (idPrefix: string): Promise<Pet | null> => {
  const pet = await fetchPetBySlug(supabase, idPrefix);
  return pet ? transformPet(pet) : null;
};

/** Fetch total pet count (head-only query) */
const fetchPetCount = async (): Promise<number> => {
  const { count, error } = await supabase
    .from('pet_listings')
    .select('*', { count: 'exact', head: true });

  if (error) throw error;
  return count ?? 0;
};

// ─── Hooks ────────────────────────────────────────────────

/** Hook to fetch all pets — cached, auto-refetches on window focus */
export const usePets = (firstPage?: Pet[]) => {
  // The server sends one page only. It is a placeholder and never enters the
  // cache, which always holds every pet.
  const { data: pets = [], isLoading, error, isPlaceholderData } = useQuery({
    queryKey: ['pets'],
    queryFn: fetchPets,
    placeholderData: firstPage,
  });

  return { pets, isLoading, error: error?.message ?? null, isPlaceholderData };
};

/** Hook to fetch a single pet by slug ID prefix */
export const usePetBySlug = (idPrefix: string | undefined, initialData?: Pet | null) => {
  return useQuery({
    queryKey: ['pet', idPrefix],
    queryFn: () => fetchPetByIdPrefix(idPrefix!),
    enabled: !!idPrefix,
    initialData: initialData ?? undefined,
    // The status can change at any moment: refresh on open, then follow realtime
    // updates (see RealtimeSync). Polling only covers a lost connection.
    initialDataUpdatedAt: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
};

/** Hook to fetch the total pet count */
export const usePetCount = () => {
  return useQuery({
    queryKey: ['petCount'],
    queryFn: fetchPetCount,
  });
};

export default usePets;
