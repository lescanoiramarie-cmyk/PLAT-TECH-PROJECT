import type { AnimalType } from '@/types/pet.types';

/** Request validation for POST /api/pets. Kept free of Next/Supabase so it is easy to test. */

export const ANIMAL_TYPES: readonly AnimalType[] = ['Dog', 'Cat', 'Bird', 'Small Pet', 'Other'];

export interface FieldError {
    field: string;
    message: string;
}

export interface ValidPet {
    pet_name: string;
    animal_type: AnimalType;
    breed: string;
    age: string;
    location: string;
    description: string | null;
    medical_info: string;
    image_url: string | null;
    caregiver_name: string;
    mobile: string;
}

export type ValidationResult =
    | { ok: true; pet: ValidPet }
    | { ok: false; errors: FieldError[] };

/** Accept any of the aliases for a field, e.g. `name` or `pet_name`. */
function firstDefined(body: Record<string, unknown>, keys: string[]): unknown {
    for (const key of keys) {
        const value = body[key];
        if (value !== undefined && value !== null) return value;
    }
    return undefined;
}

function isImageUrl(value: string): boolean {
    // Files served by this app, e.g. /images/mock/buddy-labrador.webp
    if (/^\/(?![/\\])/.test(value)) return true;
    try {
        return ['http:', 'https:'].includes(new URL(value).protocol);
    } catch {
        return false;
    }
}

export function validatePetPayload(body: unknown): ValidationResult {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        return { ok: false, errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
    }

    const data = body as Record<string, unknown>;
    const errors: FieldError[] = [];

    const text = (field: string, keys: string[], maxLength: number, required = false): string => {
        const raw = firstDefined(data, keys);
        const value = typeof raw === 'string' ? raw.trim() : '';

        if (raw !== undefined && typeof raw !== 'string') {
            errors.push({ field, message: `${field} must be a string` });
        } else if (required && !value) {
            errors.push({ field, message: `${field} is required` });
        } else if (value.length > maxLength) {
            errors.push({ field, message: `${field} must be at most ${maxLength} characters` });
        } else if (value.includes('\0')) {
            // PostgreSQL text columns cannot store NUL characters.
            errors.push({ field, message: `${field} contains invalid characters` });
        }
        return value;
    };

    const petName = text('name', ['name', 'pet_name'], 100, true);

    const species = text('species', ['species', 'type', 'animal_type'], 30, true);
    const animalType = ANIMAL_TYPES.find((type) => type.toLowerCase() === species.toLowerCase());
    if (species && !animalType) {
        errors.push({ field: 'species', message: `species must be one of: ${ANIMAL_TYPES.join(', ')}` });
    }

    const breed = text('breed', ['breed'], 100, true);

    // Age may be text ("8 months") or a number of years (2).
    let age = '';
    const rawAge = data.age;
    if (typeof rawAge === 'number') {
        if (Number.isFinite(rawAge) && rawAge >= 0 && rawAge <= 200) {
            age = `${rawAge} ${rawAge === 1 ? 'year' : 'years'}`;
        } else {
            errors.push({ field: 'age', message: 'age must be between 0 and 200' });
        }
    } else {
        age = text('age', ['age'], 50, true);
        if (age.startsWith('-')) errors.push({ field: 'age', message: 'age cannot be negative' });
    }

    const location = text('location', ['location'], 150);
    const description = text('description', ['description'], 2000);
    const medicalInfo = text('medical_info', ['medical_info'], 1000);
    const caregiverName = text('caregiver_name', ['caregiver_name'], 100);
    const mobile = text('mobile', ['mobile'], 30);

    const imageUrl = text('image_url', ['image_url', 'image'], 2048);
    if (imageUrl && !isImageUrl(imageUrl)) {
        errors.push({ field: 'image_url', message: 'image_url must be an http(s) URL or a path starting with "/"' });
    }

    if (errors.length > 0 || !animalType) return { ok: false, errors };

    return {
        ok: true,
        pet: {
            pet_name: petName,
            animal_type: animalType,
            breed,
            age,
            location: location || 'Not specified',
            description: description || null,
            medical_info: medicalInfo || 'Not specified',
            image_url: imageUrl || null,
            caregiver_name: caregiverName || 'Anonymous',
            mobile: mobile || 'Not provided',
        },
    };
}
