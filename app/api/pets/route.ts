import { NextResponse } from 'next/server';
import { createApiSupabaseClient, createServerSupabaseClient } from '@/lib/supabase/server';
import { validatePetPayload, type FieldError } from '@/lib/api/pet-payload';
import { generatePetSlug } from '@/utils/slugUtils';
import { NO_STORE, PET_STATUSES, PUBLIC_PET_COLUMNS } from '@/lib/api/pets';

/**
 * REST API for pet listings.
 *
 *   GET  /api/pets                    -> 200 OK            all pets, newest first
 *   GET  /api/pets?status=available   -> 200 OK            only that status
 *   GET  /api/pets?status=available,urgent                several statuses
 *   POST /api/pets                    -> 201 Created       validated and stored
 *                                     -> 400 Bad Request   invalid JSON or fields
 *                                     -> 401 Unauthorized  not signed in
 *                                     -> 403 Forbidden     signed in, but not an admin
 *   (database unavailable)            -> 500 Internal Server Error
 */

// Always read live data; never serve a response cached at build time.
export const dynamic = 'force-dynamic';

function badRequest(error: string, details: FieldError[] = []) {
    return NextResponse.json({ error, details }, { status: 400, headers: NO_STORE });
}

function refuse(status: 401 | 403, error: string) {
    return NextResponse.json({ error }, { status, headers: NO_STORE });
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
    const statuses = new URL(request.url).searchParams.get('status')?.split(',') ?? [];
    if (statuses.some((status) => !PET_STATUSES.includes(status))) {
        return badRequest('Invalid status filter', [
            { field: 'status', message: `status must be one of: ${PET_STATUSES.join(', ')}` },
        ]);
    }

    try {
        const supabase = await createServerSupabaseClient();
        let query = supabase
            .from('pet_listings')
            .select(PUBLIC_PET_COLUMNS)
            .order('created_at', { ascending: false });
        if (statuses.length > 0) query = query.in('status', statuses);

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
        // Only admins post pets. The owner always comes from the session and never
        // from the request body, so a listing cannot be spoofed. Row-Level Security
        // in the database enforces the same rule.
        const { client: supabase, getUser } = await createApiSupabaseClient(request);
        const { data: auth } = await getUser();
        if (!auth.user) return refuse(401, 'Please sign in first');

        const { data: isAdmin, error: roleError } = await supabase.rpc('is_admin', { check_user_id: auth.user.id });
        if (roleError) return serverError('POST role check failed', roleError);
        if (!isAdmin) return refuse(403, 'Only admins can post a pet for adoption');

        const id = crypto.randomUUID();
        const { data, error } = await supabase
            .from('pet_listings')
            .insert({
                ...result.pet,
                id,
                slug: generatePetSlug(result.pet.pet_name, id),
                status: 'available',
                user_id: auth.user.id,
            })
            .select(PUBLIC_PET_COLUMNS)
            .single();

        if (error?.code === '42501') return refuse(403, 'Only admins can post a pet for adoption');
        if (error) return serverError('POST failed', error);

        return NextResponse.json(
            { message: 'Pet created successfully', data },
            { status: 201, headers: NO_STORE },
        );
    } catch (error) {
        return serverError('POST failed', error);
    }
}
