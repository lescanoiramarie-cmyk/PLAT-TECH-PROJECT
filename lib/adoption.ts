/** Adoption application statuses, shared by the adopter pages and the admin pages. */

export type ApplicationStatus = 'pending' | 'reviewed' | 'approved' | 'completed' | 'rejected' | 'cancelled';

export const APPLICATION_STATUSES: Record<ApplicationStatus, { label: string; description: string; badge: string }> = {
    pending: { label: 'Submitted', description: 'Waiting for the admin to review the application.', badge: 'bg-yellow-100 text-yellow-800' },
    reviewed: { label: 'Under review', description: 'The admin is reviewing the application.', badge: 'bg-blue-100 text-blue-800' },
    approved: { label: 'Confirmed', description: 'The adoption is confirmed. The pet is ready to go home.', badge: 'bg-green-100 text-green-800' },
    completed: { label: 'Completed', description: 'The pet is now with its new family.', badge: 'bg-emerald-100 text-emerald-800' },
    rejected: { label: 'Not approved', description: 'The application was not approved.', badge: 'bg-red-100 text-red-800' },
    cancelled: { label: 'Cancelled', description: 'The application was cancelled by the adopter.', badge: 'bg-gray-200 text-gray-700' },
};

/** The normal path of an application, in order. */
export const APPLICATION_STEPS: readonly ApplicationStatus[] = ['pending', 'reviewed', 'approved', 'completed'];

/** Applications that still need something to happen. */
export const OPEN_STATUSES: readonly ApplicationStatus[] = ['pending', 'reviewed', 'approved'];

export function toApplicationStatus(value: string): ApplicationStatus {
    return value in APPLICATION_STATUSES ? (value as ApplicationStatus) : 'pending';
}

export function isOpenApplication(status: string): boolean {
    return (OPEN_STATUSES as readonly string[]).includes(status);
}

/** Pets in these statuses can be applied for. */
export const ADOPTABLE_PET_STATUSES = ['available', 'urgent'] as const;

export function isAdoptable(petStatus: string): boolean {
    return (ADOPTABLE_PET_STATUSES as readonly string[]).includes(petStatus);
}

export const PET_STATUS_LABELS: Record<string, { label: string; badge: string }> = {
    available: { label: 'Available', badge: 'bg-green-100 text-green-800' },
    urgent: { label: 'Urgent', badge: 'bg-red-100 text-red-800' },
    pending: { label: 'Pending', badge: 'bg-yellow-100 text-yellow-800' },
    adopted: { label: 'Adopted', badge: 'bg-blue-100 text-blue-800' },
    fostered: { label: 'Fostered', badge: 'bg-purple-100 text-purple-800' },
    rejected: { label: 'Not listed', badge: 'bg-gray-200 text-gray-700' },
    archived: { label: 'Archived', badge: 'bg-gray-200 text-gray-700' },
};

/** Messages raised by our own database rules are written for people; others are not. */
export function readableDbError(error: unknown, fallback: string): string {
    const { code, message } = (error ?? {}) as { code?: string; message?: string };
    return code === 'P0001' && message ? message : fallback;
}

// A table, column or function that the app needs does not exist yet.
const MISSING_SCHEMA_CODES = ['42703', '42P01', '42883', 'PGRST200', 'PGRST202', 'PGRST204', 'PGRST205'];

export function isDatabaseOutdated(error: unknown): boolean {
    return MISSING_SCHEMA_CODES.includes((error as { code?: string } | null)?.code ?? '');
}

export const DATABASE_OUTDATED = 'The database is older than this version of the app. Run supabase_setup.sql in the Supabase SQL Editor, then try again.';

/** For admins, who can fix it: say what is wrong instead of "please try again". */
export function adminDbError(error: unknown, fallback: string): string {
    return isDatabaseOutdated(error) ? DATABASE_OUTDATED : readableDbError(error, fallback);
}
