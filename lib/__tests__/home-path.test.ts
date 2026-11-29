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

    it('opens the page that was asked for; admins get its place in the admin panel', () => {
        expect(landingPath('/messages?to=1', false)).toBe('/messages?to=1');
        expect(landingPath('/messages?to=1', true)).toBe('/admin/messages?to=1');
        expect(landingPath('/admin/posts', true)).toBe('/admin/posts');
        expect(landingPath('/login', true)).toBe('/admin');
    });

    it('looks the role up when it is not loaded yet', async () => {
        expect(await findLandingPath(client({ data: [{ role: 'admin' }] }), 'u', '/')).toBe('/admin');
        expect(await findLandingPath(client({ data: [] }), 'u', '/')).toBe('/');
    });

    it('never opens a member page for an admin', async () => {
        expect(await findLandingPath(client({ data: [{ role: 'admin' }] }), 'u', '/pet/luna')).toBe('/admin/listings?pet=luna');
        expect(await findLandingPath(client({ data: [] }), 'u', '/pet/luna')).toBe('/pet/luna');
    });

    it('does not look it up for the admin panel, which checks the role itself', async () => {
        const db = client({ data: [] });
        expect(await findLandingPath(db, 'u', '/admin/messages?conversation=1')).toBe('/admin/messages?conversation=1');
        expect(db.from).not.toHaveBeenCalled();
    });

    it('never fails a sign-in', async () => {
        expect(await findLandingPath(client({ data: null, error: {} }), 'u', '/')).toBe('/');
        expect(await findLandingPath(client(new Error('offline')), 'u', '/')).toBe('/');
        expect(await findLandingPath(client({ data: [] }), undefined, '/')).toBe('/');
    });
});
