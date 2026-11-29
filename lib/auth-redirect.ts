import { supabase } from '@/lib/supabase/client';
import { safeNextPath } from '@/lib/safe-path';

/**
 * Where Supabase sends the browser back to after Google sign-in or after an
 * e-mail link. It uses the address the visitor is on right now, so the same
 * build works on localhost and on Render.
 *
 * Supabase only accepts addresses on its allow list (Authentication > URL
 * Configuration > Redirect URLs); otherwise it falls back to its Site URL.
 */
export function authCallbackUrl(next?: string, flow?: 'signup' | 'email_change'): string {
    const url = new URL('/auth/callback', window.location.origin);
    const path = safeNextPath(next);
    if (path !== '/') url.searchParams.set('next', path);
    if (flow) url.searchParams.set('flow', flow);
    return url.toString();
}

/** Ask Supabase whether Google sign-in is switched on. Unknown counts as yes. */
async function isGoogleEnabled(): Promise<boolean> {
    try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
            headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '' },
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) return true;
        const settings: { external?: { google?: boolean } } = await response.json();
        return settings.external?.google !== false;
    } catch {
        return true;
    }
}

/** Start Google sign-in. Returns an error message, or null while redirecting. */
export async function signInWithGoogle(next?: string): Promise<string | null> {
    if (!(await isGoogleEnabled())) {
        return 'Google sign-in is not enabled for this site yet. Please use your email and password.';
    }
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authCallbackUrl(next), queryParams: { prompt: 'select_account' } },
    });
    return error?.message ?? null;
}
