/** Shared by /api/pets and /api/pets/[id]. */

export const PET_STATUSES = ['available', 'pending', 'urgent', 'adopted', 'fostered', 'rejected', 'archived'];

// The caregiver's phone number is deliberately left out of the bulk API; the
// pet details page loads it for a single pet.
export const PUBLIC_PET_COLUMNS =
    'id, pet_name, animal_type, breed, age, location, description, medical_info, image_url, status, caregiver_name, slug, created_at, updated_at';

export const NO_STORE = { 'Cache-Control': 'no-store' };
