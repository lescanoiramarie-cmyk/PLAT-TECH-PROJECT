'use client';

import { useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { resizeAndConvertToWebP } from '@/lib/imageUtils';

/** Change or remove the profile photo. Saved immediately. */
export default function AvatarEditor() {
    const { user, profile, refreshProfile } = useAuth();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    if (!user) return null;

    const name = profile?.display_name || user.email;

    const save = async (avatarUrl: string | null) => {
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
            .eq('id', user.id);
        if (updateError) throw updateError;
        await refreshProfile();
    };

    const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setBusy(true);
        setError('');
        try {
            const blob = await resizeAndConvertToWebP(file, 512, 0.85);
            const path = `${user.id}/avatar-${Date.now()}.webp`;
            const { error: uploadError } = await supabase.storage.from('community-images').upload(path, blob, { contentType: 'image/webp' });
            if (uploadError) throw uploadError;
            await save(supabase.storage.from('community-images').getPublicUrl(path).data.publicUrl);
        } catch (uploadError) {
            console.error('Avatar upload failed:', uploadError);
            setError('The photo could not be saved. Please try another one.');
        } finally {
            setBusy(false);
        }
    };

    const handleRemove = async () => {
        setBusy(true);
        setError('');
        try {
            await save(null);
        } catch {
            setError('The photo could not be removed. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mb-6">
            <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-playful-teal text-3xl font-bold text-white">
                    {profile?.avatar_url ? <img src={profile.avatar_url} alt="Your profile photo" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-playful-teal/10 px-4 text-sm font-semibold text-playful-teal-text focus-within:ring-2 focus-within:ring-playful-teal-text hover:bg-playful-teal/20">
                        {busy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Camera aria-hidden="true" className="h-4 w-4" />}
                        {busy ? 'Saving...' : 'Change photo'}
                        <input type="file" accept="image/*" onChange={handleFile} disabled={busy} className="sr-only" />
                    </label>
                    {profile?.avatar_url && (
                        <button type="button" onClick={handleRemove} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
                            <Trash2 aria-hidden="true" className="h-4 w-4" /> Remove
                        </button>
                    )}
                </div>
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
    );
}
