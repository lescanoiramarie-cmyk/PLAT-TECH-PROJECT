'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import { authCallbackUrl } from '@/lib/auth-redirect';
import { useRouter } from 'next/navigation';
import {
    User, Mail, Lock, ArrowLeft, Save, Check,
    AlertTriangle, Eye, EyeOff, Link2, Unlink,
} from 'lucide-react';
import PrimaryButton from '@/components/ui/PrimaryButton';
import PawprintLoader from '@/components/ui/PawprintLoader';
import AvatarEditor from '@/components/profile/AvatarEditor';

interface AccountSettingsProps {
    /** Address of this page, for sign-in and for links in e-mails */
    path: string;
    /** Page to go back to; left out in the admin panel, which has its own menu */
    backHref?: string;
}

export default function AccountSettings({ path, backHref }: AccountSettingsProps) {
    const { user, profile, isLoading, refreshProfile } = useAuth();
    const router = useRouter();

    // Profile fields
    const [username, setUsername] = useState('');
    const [accountType, setAccountType] = useState('individual');
    const [organizationName, setOrganizationName] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [phone, setPhone] = useState('');
    const [bio, setBio] = useState('');
    const [location, setLocation] = useState('');

    // Email change
    const [newEmail, setNewEmail] = useState('');
    const [emailSent, setEmailSent] = useState(false);

    // Password change
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [showConfirmPw, setShowConfirmPw] = useState(false);
    const [passwordChanged, setPasswordChanged] = useState(false);

    // Google link status
    const [identities, setIdentities] = useState<{ provider: string; identity_id: string }[]>([]);

    // UI state
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [emailError, setEmailError] = useState<string | null>(null);

    // Load profile data into the form once. The profile is reloaded in the
    // background (for example when the tab regains focus), which must not undo
    // what is being typed.
    const loadedFor = useRef<string | null>(null);
    useEffect(() => {
        if (profile && loadedFor.current !== profile.id) {
            loadedFor.current = profile.id;
            setUsername(profile.username || '');
            setAccountType(profile.account_type || 'individual');
            setOrganizationName(profile.organization_name || '');
            setDisplayName(profile.display_name || '');
            setPhone(profile.phone || '');
            setBio(profile.bio || '');
            setLocation(profile.location || '');
        }
    }, [profile]);

    // Load identities (Google linked?)
    const loadIdentities = useCallback(async () => {
        const { data } = await supabase.auth.getUserIdentities();
        if (data?.identities) {
            setIdentities(data.identities.map(i => ({ provider: i.provider, identity_id: i.identity_id })));
        }
    }, []);

    useEffect(() => {
        if (user) loadIdentities();
    }, [user, loadIdentities]);

    const isGoogleLinked = identities.some(i => i.provider === 'google');
    const isEmailProvider = identities.some(i => i.provider === 'email');

    // Save profile
    const handleSaveProfile = async () => {
        if (!user) return;
        setError(null);
        setSaved(false);
        const newUsername = username.trim().toLowerCase();
        if (!displayName.trim()) {
            setError('Please enter your full name');
            return;
        }
        if (newUsername !== profile?.username && !/^[a-z0-9_]{3,20}$/.test(newUsername)) {
            setError('The username needs 3-20 characters: lowercase letters, numbers and underscores');
            return;
        }
        if (accountType === 'organization' && !organizationName.trim()) {
            setError('Please enter your organization name');
            return;
        }
        setSaving(true);
        try {
            const { error: updateError } = await supabase
                .from('profiles')
                .update({
                    username: newUsername,
                    account_type: accountType,
                    organization_name: accountType === 'organization' ? organizationName.trim() : null,
                    display_name: displayName.trim(),
                    phone: phone.trim() || null,
                    bio: bio.trim() || null,
                    location: location.trim() || null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', user.id);

            if (updateError?.code === '23505') throw new Error('This username is already taken');
            if (updateError) throw new Error('Your profile could not be saved. Please try again.');
            await refreshProfile();
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to update profile');
        } finally {
            setSaving(false);
        }
    };

    // Change email
    const handleEmailChange = async () => {
        setEmailError(null);
        setEmailSent(false);
        if (!newEmail.trim()) {
            setEmailError('Please enter a new email address');
            return;
        }
        try {
            const { error } = await supabase.auth.updateUser(
                { email: newEmail.trim() },
                { emailRedirectTo: authCallbackUrl(path, 'email_change') },
            );
            if (error) throw error;
            setEmailSent(true);
            setNewEmail('');
        } catch (err: unknown) {
            setEmailError(err instanceof Error ? err.message : 'Failed to update email');
        }
    };

    // Change password
    const handlePasswordChange = async () => {
        setPasswordError(null);
        setPasswordChanged(false);
        if (newPassword.length < 6) {
            setPasswordError('Password must be at least 6 characters');
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError('Passwords do not match');
            return;
        }
        try {
            // If user has email provider, verify current password first
            if (isEmailProvider) {
                if (!currentPassword) {
                    setPasswordError('Please enter your current password');
                    return;
                }
                const { error: verifyError } = await supabase.auth.signInWithPassword({
                    email: user!.email,
                    password: currentPassword,
                });
                if (verifyError) {
                    setPasswordError('Current password is incorrect');
                    return;
                }
            }
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) throw error;
            setPasswordChanged(true);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setTimeout(() => setPasswordChanged(false), 3000);
        } catch (err: unknown) {
            setPasswordError(err instanceof Error ? err.message : 'Failed to update password');
        }
    };

    // Link Google
    const handleLinkGoogle = async () => {
        setError(null);
        try {
            const { error } = await supabase.auth.linkIdentity({
                provider: 'google',
                options: {
                    redirectTo: authCallbackUrl(path),
                },
            });
            if (error) throw error;
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to link Google account');
        }
    };

    // Unlink Google
    const handleUnlinkGoogle = async () => {
        setError(null);
        if (identities.length <= 1) {
            setError('You cannot unlink your only sign-in method');
            return;
        }
        const googleIdentity = identities.find(i => i.provider === 'google');
        if (!googleIdentity) return;
        try {
            const { error } = await supabase.auth.unlinkIdentity({
                provider: 'google',
                identity_id: googleIdentity.identity_id,
            } as Parameters<typeof supabase.auth.unlinkIdentity>[0]);
            if (error) throw error;
            await loadIdentities();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to unlink Google account');
        }
    };

    useEffect(() => {
        if (!isLoading && !user) router.replace(`/login?redirect=${path}`);
    }, [isLoading, user, router, path]);

    if (isLoading || !user) {
        return <PawprintLoader fullScreen size="lg" message="Loading settings..." />;
    }

    return (
        <div className={backHref ? 'pt-6 lg:pt-8 pb-16 bg-playful-cream min-h-screen' : ''}>
            <div className={backHref ? 'max-w-2xl mx-auto px-4' : 'max-w-2xl'}>
                {/* Back button */}
                {backHref && (
                    <button
                        onClick={() => router.push(backHref)}
                        className="flex items-center gap-2 text-sm text-gray-500 hover:text-playful-coral mb-6 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Profile
                    </button>
                )}

                <h1 className="text-2xl font-heading font-black text-playful-text mb-8">Edit Profile &amp; Settings</h1>

                {/* ─────── PROFILE SECTION ─────── */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
                    <h2 className="text-lg font-bold text-playful-text mb-5 flex items-center gap-2">
                        <User className="w-5 h-5 text-playful-coral" />
                        Profile Information
                    </h2>

                    <AvatarEditor />

                    {/* Username */}
                    <div className="mb-4">
                        <label htmlFor="settings-username" className="block text-sm font-semibold text-gray-600 mb-1">Username</label>
                        <div className="relative">
                            <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-gray-400">@</span>
                            <input
                                id="settings-username"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                                maxLength={20}
                                autoCapitalize="none"
                                autoComplete="off"
                                className="w-full pl-9 pr-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all"
                            />
                        </div>
                        <p className="mt-1 text-xs text-gray-500">3-20 characters: lowercase letters, numbers and underscores. Changing it also changes the link to your profile.</p>
                    </div>

                    {/* Account type */}
                    <div className="mb-4">
                        <label htmlFor="settings-account-type" className="block text-sm font-semibold text-gray-600 mb-1">Account Type</label>
                        <select id="settings-account-type" value={accountType} onChange={(e) => setAccountType(e.target.value)} className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all">
                            <option value="individual">Individual</option>
                            <option value="organization">Organization</option>
                        </select>
                    </div>
                    {accountType === 'organization' && (
                        <div className="mb-4">
                            <label htmlFor="settings-organization" className="block text-sm font-semibold text-gray-600 mb-1">Organization Name</label>
                            <input id="settings-organization" type="text" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} maxLength={120} className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all" />
                        </div>
                    )}

                    {/* Display Name */}
                    <div className="mb-4">
                        <label htmlFor="settings-name" className="block text-sm font-semibold text-gray-600 mb-1">Full Name</label>
                        <input
                            type="text"
                            id="settings-name"
                            maxLength={100}
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Your full name"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all"
                        />
                    </div>

                    {/* Phone */}
                    <div className="mb-4">
                        <label htmlFor="settings-phone" className="block text-sm font-semibold text-gray-600 mb-1">Phone</label>
                        <input
                            type="tel"
                            id="settings-phone"
                            maxLength={30}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Your phone number"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all"
                        />
                    </div>

                    {/* Location */}
                    <div className="mb-4">
                        <label htmlFor="settings-location" className="block text-sm font-semibold text-gray-600 mb-1">Location</label>
                        <input
                            type="text"
                            id="settings-location"
                            maxLength={100}
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="City, State"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all"
                        />
                    </div>

                    {/* Bio */}
                    <div className="mb-5">
                        <label htmlFor="settings-bio" className="block text-sm font-semibold text-gray-600 mb-1">Bio</label>
                        <textarea
                            id="settings-bio"
                            maxLength={500}
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder="Tell us about yourself..."
                            rows={3}
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-playful-coral/30 focus:border-playful-coral transition-all"
                        />
                    </div>

                    {error && (
                        <div role="alert" className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            {error}
                        </div>
                    )}

                    {/* Save button */}
                    <PrimaryButton
                        onClick={handleSaveProfile}
                        disabled={saving}
                        className="w-full sm:w-auto"
                    >
                        {saved ? (
                            <span className="flex items-center gap-2"><Check className="w-4 h-4" /> Saved!</span>
                        ) : saving ? (
                            'Saving...'
                        ) : (
                            <span className="flex items-center gap-2"><Save className="w-4 h-4" /> Save Changes</span>
                        )}
                    </PrimaryButton>
                </div>

                {/* ─────── EMAIL SECTION ─────── */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
                    <h2 className="text-lg font-bold text-playful-text mb-5 flex items-center gap-2">
                        <Mail className="w-5 h-5 text-blue-500" />
                        Email Address
                    </h2>

                    <div className="mb-4">
                        <label className="block text-sm font-semibold text-gray-600 mb-1">Current Email</label>
                        <input
                            type="text"
                            value={user.email}
                            disabled
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed text-sm"
                        />
                    </div>

                    <div className="mb-4">
                        <label className="block text-sm font-semibold text-gray-600 mb-1">New Email</label>
                        <input
                            type="email"
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                            placeholder="Enter new email address"
                            className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
                        />
                    </div>

                    {emailError && (
                        <p className="text-sm text-red-500 mb-3 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> {emailError}
                        </p>
                    )}
                    {emailSent && (
                        <p className="text-sm text-green-600 mb-3 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Confirmation email sent to your new address. Please check your inbox.
                        </p>
                    )}

                    <PrimaryButton onClick={handleEmailChange} className="w-full sm:w-auto">
                        Update Email
                    </PrimaryButton>
                </div>

                {/* ─────── PASSWORD SECTION ─────── */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
                    <h2 className="text-lg font-bold text-playful-text mb-5 flex items-center gap-2">
                        <Lock className="w-5 h-5 text-amber-500" />
                        Change Password
                    </h2>

                    {isEmailProvider && (
                        <div className="mb-4">
                            <label className="block text-sm font-semibold text-gray-600 mb-1">Current Password</label>
                            <div className="relative">
                                <input
                                    type={showCurrentPw ? 'text' : 'password'}
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Enter current password"
                                    className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 transition-all"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowCurrentPw(!showCurrentPw)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="mb-4">
                        <label className="block text-sm font-semibold text-gray-600 mb-1">New Password</label>
                        <div className="relative">
                            <input
                                type={showNewPw ? 'text' : 'password'}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Enter new password"
                                className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowNewPw(!showNewPw)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    <div className="mb-4">
                        <label className="block text-sm font-semibold text-gray-600 mb-1">Confirm New Password</label>
                        <div className="relative">
                            <input
                                type={showConfirmPw ? 'text' : 'password'}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Re-enter new password"
                                className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPw(!showConfirmPw)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    {passwordError && (
                        <p className="text-sm text-red-500 mb-3 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> {passwordError}
                        </p>
                    )}
                    {passwordChanged && (
                        <p className="text-sm text-green-600 mb-3 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Password updated successfully!
                        </p>
                    )}

                    <PrimaryButton onClick={handlePasswordChange} className="w-full sm:w-auto">
                        Update Password
                    </PrimaryButton>
                </div>

                {/* ─────── CONNECTED ACCOUNTS ─────── */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
                    <h2 className="text-lg font-bold text-playful-text mb-5 flex items-center gap-2">
                        <Link2 className="w-5 h-5 text-green-500" />
                        Connected Accounts
                    </h2>

                    {/* Google */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 rounded-xl">
                        <div className="flex items-center gap-3">
                            <img
                                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                                alt="Google"
                                className="w-6 h-6"
                            />
                            <div>
                                <p className="text-sm font-semibold text-gray-700">Google</p>
                                <p className="text-xs text-gray-400">
                                    {isGoogleLinked ? 'Connected' : 'Not connected'}
                                </p>
                            </div>
                        </div>
                        {isGoogleLinked ? (
                            <button
                                onClick={handleUnlinkGoogle}
                                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-red-500 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                            >
                                <Unlink className="w-3.5 h-3.5" />
                                Unlink
                            </button>
                        ) : (
                            <button
                                onClick={handleLinkGoogle}
                                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-playful-coral bg-white border border-playful-coral/30 rounded-lg hover:bg-playful-coral/5 transition-colors"
                            >
                                <Link2 className="w-3.5 h-3.5" />
                                Connect
                            </button>
                        )}
                    </div>
                </div>

                {/* ─────── ACCOUNT INFO ─────── */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <h2 className="text-lg font-bold text-playful-text mb-4">Account Info</h2>
                    <div className="space-y-3 text-sm text-gray-500">
                        <div className="flex justify-between">
                            <span>Account Type</span>
                            <span className="font-medium text-gray-700 capitalize">{profile?.account_type || 'Individual'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Member Since</span>
                            <span className="font-medium text-gray-700">
                                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', {
                                    month: 'long', year: 'numeric'
                                }) : '—'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
