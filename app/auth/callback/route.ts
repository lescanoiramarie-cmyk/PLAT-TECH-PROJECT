import { createServerClient } from '@supabase/ssr';
import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import type { Database } from '@/lib/supabase/types';
import { findLandingPath } from '@/lib/home-path';
import { safeNextPath } from '@/lib/safe-path';

const EMAIL_TYPES: readonly string[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'];

export async function GET(request: Request) {
    const { searchParams, origin: requestOrigin } = new URL(request.url);
    // Render terminates HTTPS at its proxy, so request.url holds the internal
    // address. The forwarded host is the public .onrender.com domain.
    const forwardedHost = request.headers.get('x-forwarded-host');
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0] ?? 'https';
    const origin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : requestOrigin;

    const code = searchParams.get('code');
    const tokenHash = searchParams.get('token_hash');
    const type = searchParams.get('type');
    const flow = searchParams.get('flow');
    const next = safeNextPath(searchParams.get('next'));
    const toLogin = (params: Record<string, string>) => {
        const query = new URLSearchParams(params);
        if (next !== '/') query.set('redirect', next);
        return NextResponse.redirect(`${origin}/login?${query}`);
    };

    // Supabase reports expired or already used links this way.
    if (searchParams.get('error') || searchParams.get('error_code')) {
        return toLogin({ error: searchParams.get('error_code') === 'otp_expired' ? 'link_expired' : 'auth_callback_failed' });
    }

    if (code || tokenHash) {
        const cookieStore = await cookies();
        const supabase = createServerClient<Database>(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookies: {
                    getAll() {
                        return cookieStore.getAll();
                    },
                    setAll(cookiesToSet) {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        );
                    },
                },
            }
        );

        if (tokenHash && type && EMAIL_TYPES.includes(type)) {
            const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
            if (!error) return NextResponse.redirect(`${origin}${await findLandingPath(supabase, data.user?.id, next)}`);
            return toLogin({ error: 'link_expired' });
        }

        if (code) {
            const { data, error } = await supabase.auth.exchangeCodeForSession(code);
            if (!error) return NextResponse.redirect(`${origin}${await findLandingPath(supabase, data.user?.id, next)}`);

            // Supabase issues a code only after it has confirmed the address, but
            // the code can be exchanged only in the browser that signed up. When
            // the e-mail is opened on another device, ask for a normal sign-in.
            if (flow === 'signup' || flow === 'email_change') return toLogin({ confirmed: '1' });
        }
    }

    // Something went wrong — redirect to login with error
    return toLogin({ error: 'auth_callback_failed' });
}
