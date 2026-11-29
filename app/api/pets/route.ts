import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { validatePetPayload, type FieldError } from '@/lib/api/pet-payload';
import { generatePetSlug } from '@/utils/slugUtils';

/**
 * REST API for pet listings.
 *
 *   GET  /api/pets                    -> 200 OK            all pets, newest first
 *   GET  /api/pets?status=available   -> 200 OK            only that status
 *   POST /api/pets                    -> 201 Created       validated and stored
 *                                     -> 400 Bad Request   invalid JSON or fields
 *   (database unavailable)            -> 500 Internal Server Error
 */

// Always read live data; never serve a response cached at build time.
export const dynamic = 'force-dynamic';

const STATUSES = ['available', 'pending', 'urgent', 'adopted', 'fostered', 'rejected', 'archived'];

// The caregiver's phone number is deliberately left out of the bulk API; the
// pet details page loads it for a single pet.
const PUBLIC_COLUMNS =
    'id, pet_name, animal_type, breed, age, location, description, medical_info, image_url, status, caregiver_name, slug, created_at, updated_at';

const NO_STORE = { 'Cache-Control': 'no-store' };

function badRequest(error: string, details: FieldError[] = []) {
    return NextResponse.json({ error, details }, { status: 400, headers: NO_STORE });
}

function serverError(context: string, cause: unknown) {
    console.error(`[api/pets] ${context}:`, cause);
    const code = (cause as { code?: string } | null)?.code;
    const error = code === 'PGRST205' || code === '42P01'
        ? 'Database is not set up: run supabase_setup.sql in the Supabase SQL Editor.'
        : 'The database could not complete the request. Please try again.';
    return NextResponse.json({ error }, { status: 500, headers: NO_STORE });
}

export async function GET(request: Request) {
    const status = new URL(request.url).searchParams.get('status');
    if (status !== null && !STATUSES.includes(status)) {
        return badRequest('Invalid status filter', [
            { field: 'status', message: `status must be one of: ${STATUSES.join(', ')}` },
        ]);
    }

    try {
        const supabase = await createServerSupabaseClient();
        let query = supabase
            .from('pet_listings')
            .select(PUBLIC_COLUMNS)
            .order('created_at', { ascending: false });
        if (status !== null) query = query.eq('status', status);

        const { data, error } = await query;
        if (error) return serverError('GET failed', error);

        return NextResponse.json({ count: data.length, data }, { status: 200, headers: NO_STORE });
    } catch (error) {
        return serverError('GET failed', error);
    }
}

export async function POST(request: Request) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return badRequest('Request body must be valid JSON');
    }

    const result = validatePetPayload(body);
    if (!result.ok) return badRequest('Validation failed', result.errors);

    try {
        const supabase = await createServerSupabaseClient();

        // Login is optional. The owner always comes from the session cookie and
        // never from the request body, so a listing cannot be spoofed.
        const { data: auth } = await supabase.auth.getUser();

        const id = crypto.randomUUID();
        const { data, error } = await supabase
            .from('pet_listings')
            .insert({
                ...result.pet,
                id,
                slug: generatePetSlug(result.pet.pet_name, id),
                status: 'available',
                user_id: auth.user?.id ?? null,
            })
            .select(PUBLIC_COLUMNS)
            .single();

        if (error) return serverError('POST failed', error);

        return NextResponse.json(
            { message: 'Pet created successfully', data },
            { status: 201, headers: NO_STORE },
        );
    } catch (error) {
        return serverError('POST failed', error);
    }
}
