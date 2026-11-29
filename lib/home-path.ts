import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';

/** Where a person belongs after signing in: a page they asked for, or their home. */
export function landingPath(requested: string, isAdmin: boolean): string {
    return requested === '/' && isAdmin ? '/admin' : requested;
}

/** The same, for moments when the roles are not loaded yet. Never fails a sign-in. */
export async function findLandingPath(
    client: Pick<SupabaseClient<Database>, 'from'>,
    userId: string | undefined,
    requested: string,
): Promise<string> {
    if (requested !== '/' || !userId) return requested;
    try {
        const { data } = await client.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').limit(1);
        return landingPath(requested, !!data?.length);
    } catch {
        return requested;
    }
}
