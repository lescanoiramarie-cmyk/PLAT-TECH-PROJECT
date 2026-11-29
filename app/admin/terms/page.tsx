import type { Metadata } from 'next';
import TermsAndConditions from '@/views/TermsAndConditions';

export const metadata: Metadata = { title: 'Terms and Conditions', robots: { index: false } };

/** The text that admins agree to when they list a pet, inside the admin panel. */
export default function AdminTermsAndConditionsPage() {
    return <TermsAndConditions />;
}
