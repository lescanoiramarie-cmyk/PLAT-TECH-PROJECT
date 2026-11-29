import type { Metadata } from 'next';
import PrivacyPolicy from '@/views/PrivacyPolicy';

export const metadata: Metadata = { title: 'Privacy Policy', robots: { index: false } };

/** The text that admins agree to when they list a pet, inside the admin panel. */
export default function AdminPrivacyPolicyPage() {
    return <PrivacyPolicy />;
}
