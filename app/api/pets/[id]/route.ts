import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { validatePetPayload, type FieldError } from '@/lib/api/pet-payload';
import { NO_STORE, PET_STATUSES, PUBLIC_PET_COLUMNS } from '@/lib/api/pets';
import { generatePetSlug } from '@/utils/slugUtils';

/**
 * REST API for one pet listing.
 *
 *   GET    /api/pets/:id   -> 200 OK
 *   PATCH  /api/pets/:id   -> 200 OK          send only the fields to change
 *   DELETE /api/pets/:id   -> 200 OK
 *
 * PATCH and DELETE need the listing's owner or an admin (401 not signed in,
 * 403 someone else's listing). 400 invalid input, 404 no such pet, 500 database.
 * Row-Level Security in the database enforces the same rules.
 */

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(status: number, error: string, details?: FieldError[]) {
    return NextResponse.json({ error, ...(details ? { details } : {}) }, { status, headers: NO_STORE });
}

function serverError(context: string, cause: unknown) {
    console.error(`[api/pets/:id] ${context}:`, cause);
    return fail(500, 'The database could not complete the request. Please try again.');
}

export async function GET(_request: Request, { params }: Context) {
    const { id } = await params;
    if (!UUID.test(id)) return fail(404, 'Pet not found');

    try {
        const supabase = await createServerSupabaseClient();
        const { data, error } = await supabase.from('pet_listings').select(PUBLIC_PET_COLUMNS).eq('id', id).maybeSingle();
        if (error) return serverError('GET failed', error);
        if (!data) return fail(404, 'Pet not found');
        return NextResponse.json({ data }, { status: 200, headers: NO_STORE });
    } catch (error) {
        return serverError('GET failed', error);
    }
}

export async function PATCH(request: Request, { params }: Context) {
    const { id } = await params;
    if (!UUID.test(id)) return fail(404, 'Pet not found');

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return fail(400, 'Request body must be valid JSON', []);
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        return fail(400, 'Request body must be a JSON object', []);
    }
    const changes = body as Record<string, unknown>;

    const status = changes.status;
    if (status !== undefined && (typeof status !== 'string' || !PET_STATUSES.includes(status))) {
        return fail(400, 'Validation failed', [{ field: 'status', message: `status must be one of: ${PET_STATUSES.join(', ')}` }]);
    }

    try {
        const supabase = await createServerSupabaseClient();
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user) return fail(401, 'Please sign in first');

        const { data: current, error: readError } = await supabase.from('pet_listings').select('*').eq('id', id).maybeSingle();
        if (readError) return serverError('PATCH read failed', readError);
        if (!current) return fail(404, 'Pet not found');

        // Aliases accepted by POST count as a change of the same field.
        const pick = (keys: string[], fallback: unknown) => {
            const key = keys.find((candidate) => changes[candidate] !== undefined);
            return key === undefined ? fallback : changes[key];
        };
        const result = validatePetPayload({
            name: pick(['name', 'pet_name'], current.pet_name),
            species: pick(['species', 'type', 'animal_type'], current.animal_type),
            breed: pick(['breed'], current.breed),
            age: pick(['age'], current.age),
            location: pick(['location'], current.location),
            description: pick(['description'], current.description),
            medical_info: pick(['medical_info'], current.medical_info),
            image_url: pick(['image_url', 'image'], current.image_url),
            caregiver_name: pick(['caregiver_name'], current.caregiver_name),
            mobile: pick(['mobile'], current.mobile),
        });
        if (!result.ok) return fail(400, 'Validation failed', result.errors);

        const { data, error } = await supabase
            .from('pet_listings')
            .update({
                ...result.pet,
                slug: generatePetSlug(result.pet.pet_name, id),
                ...(status === undefined ? {} : { status }),
            })
            .eq('id', id)
            .select(PUBLIC_PET_COLUMNS)
            .maybeSingle();
        if (error) return serverError('PATCH failed', error);
        // Row-Level Security hides rows this member may not change.
        if (!data) return fail(403, 'You can only edit your own listings');

        return NextResponse.json({ message: 'Pet updated successfully', data }, { status: 200, headers: NO_STORE });
    } catch (error) {
        return serverError('PATCH failed', error);
    }
}

export async function DELETE(_request: Request, { params }: Context) {
    const { id } = await params;
    if (!UUID.test(id)) return fail(404, 'Pet not found');

    try {
        const supabase = await createServerSupabaseClient();
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user) return fail(401, 'Please sign in first');

        const { data, error } = await supabase.from('pet_listings').delete().eq('id', id).select('id').maybeSingle();
        if (error) return serverError('DELETE failed', error);
        if (!data) {
            const { data: existing } = await supabase.from('pet_listings').select('id').eq('id', id).maybeSingle();
            return existing ? fail(403, 'You can only delete your own listings') : fail(404, 'Pet not found');
        }
        return NextResponse.json({ message: 'Pet deleted successfully' }, { status: 200, headers: NO_STORE });
    } catch (error) {
        return serverError('DELETE failed', error);
    }
}
