import { describe, expect, it, vi } from 'vitest';
import { findLandingPath, landingPath } from '../home-path';

function client(result: unknown) {
    const limit = vi.fn().mockImplementation(async () => { if (result instanceof Error) throw result; return result; });
    const from = vi.fn(() => ({ select: () => ({ eq: () => ({ eq: () => ({ limit }) }) }) }));
    return { from } as unknown as Parameters<typeof findLandingPath>[0] & { from: ReturnType<typeof vi.fn> };
}

describe('where people land after signing in', () => {
    it('sends admins to the dashboard and members to the home page', () => {
        expect(landingPath('/', true)).toBe('/admin');
        expect(landingPath('/', false)).toBe('/');
    });

    it('keeps a page that was asked for', () => {
        expect(landingPath('/messages?to=1', true)).toBe('/messages?to=1');
    });

    it('looks the role up when it is not loaded yet', async () => {
        expect(await findLandingPath(client({ data: [{ role: 'admin' }] }), 'u', '/')).toBe('/admin');
        expect(await findLandingPath(client({ data: [] }), 'u', '/')).toBe('/');
    });

    it('does not look it up when another page was asked for', async () => {
        const db = client({ data: [{ role: 'admin' }] });
        expect(await findLandingPath(db, 'u', '/pet/luna')).toBe('/pet/luna');
        expect(db.from).not.toHaveBeenCalled();
    });

    it('never fails a sign-in', async () => {
        expect(await findLandingPath(client({ data: null, error: {} }), 'u', '/')).toBe('/');
        expect(await findLandingPath(client(new Error('offline')), 'u', '/')).toBe('/');
        expect(await findLandingPath(client({ data: [] }), undefined, '/')).toBe('/');
    });
});
