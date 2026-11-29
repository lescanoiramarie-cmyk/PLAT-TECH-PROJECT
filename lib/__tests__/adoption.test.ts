import { describe, expect, it } from 'vitest';
import { adminDbError, DATABASE_OUTDATED, isDatabaseOutdated, readableDbError } from '../adoption';

describe('database error messages', () => {
    it.each(['42703', 'PGRST204', 'PGRST205', 'PGRST202'])('explains an outdated database (%s) to admins', (code) => {
        expect(isDatabaseOutdated({ code })).toBe(true);
        expect(adminDbError({ code, message: 'column x does not exist' }, 'Try again.')).toBe(DATABASE_OUTDATED);
    });

    it('shows our own rules as they are written', () => {
        const error = { code: 'P0001', message: 'Another application for Luna is already confirmed.' };
        expect(adminDbError(error, 'Try again.')).toBe(error.message);
        expect(readableDbError(error, 'Try again.')).toBe(error.message);
    });

    it('hides other technical messages', () => {
        expect(adminDbError({ code: '23505', message: 'duplicate key' }, 'Try again.')).toBe('Try again.');
        expect(adminDbError(null, 'Try again.')).toBe('Try again.');
        expect(isDatabaseOutdated(null)).toBe(false);
    });
});
