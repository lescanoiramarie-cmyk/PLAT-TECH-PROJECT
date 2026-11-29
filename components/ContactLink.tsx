import Link from 'next/link';
import { CONTACT_EMAIL, SUPPORT_PATH } from '@/lib/site';

/**
 * The way to reach the site's admins: the e-mail address from
 * NEXT_PUBLIC_CONTACT_EMAIL when it is set, otherwise the support chat.
 */
export default function ContactLink({ className, children }: { className?: string; children?: React.ReactNode }) {
    return CONTACT_EMAIL
        ? <a href={`mailto:${CONTACT_EMAIL}`} className={className}>{children ?? CONTACT_EMAIL}</a>
        : <Link href={SUPPORT_PATH} className={className}>{children ?? 'message the Pawdoption admins'}</Link>;
}
