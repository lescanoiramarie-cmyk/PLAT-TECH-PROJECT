import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';
import { isAdminArea, toAdminPath } from '@/lib/admin-path';

/** Where a person belongs after signing in. Admins always land in the admin panel. */
export function landingPath(requested: string, isAdmin: boolean): string {
    if (!isAdmin) return requested;
    const path = toAdminPath(requested);
    return path.startsWith('/admin') || path.startsWith('/reset-password') ? path : '/admin';
}

/** The same, for moments when the roles are not loaded yet. Never fails a sign-in. */
export async function findLandingPath(
    client: Pick<SupabaseClient<Database>, 'from'>,
    userId: string | undefined,
    requested: string,
): Promise<string> {
    // The admin panel checks the role itself.
    if (!userId || (isAdminArea(requested.split(/[?#]/)[0]) && !requested.startsWith('/login'))) return requested;
    try {
        const { data } = await client.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').limit(1);
        return landingPath(requested, !!data?.length);
    } catch {
        return requested;
    }
}
