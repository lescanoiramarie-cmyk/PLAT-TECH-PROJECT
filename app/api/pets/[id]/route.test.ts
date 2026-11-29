import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: mocks.createClient }));

import { DELETE, GET, PATCH } from './route';

const ID = 'a1b2c3d4-1111-4a11-8a11-000000000001';
const current = {
    id: ID, pet_name: 'Buddy', animal_type: 'Dog', breed: 'Labrador', age: '2 years', location: 'Malvar',
    description: 'Nice', medical_info: 'Healthy', image_url: null, caregiver_name: 'Ana', mobile: '0900', status: 'available',
};
const context = (id = ID) => ({ params: Promise.resolve({ id }) });
const patch = (body: string, id = ID) => PATCH(new Request('http://localhost/api/pets/x', { method: 'PATCH', body }), context(id));

/** `row`: what SELECT finds. `changed`: what UPDATE / DELETE may touch under RLS. */
function mockSupabase({ row = current as unknown, changed = current as unknown, signedIn = true, error = null as unknown } = {}) {
    const update = vi.fn();
    const chain = (data: unknown) => {
        const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: error ? null : data, error }) };
        return query;
    };
    mocks.createClient.mockResolvedValue({
        auth: { getUser: async () => ({ data: { user: signedIn ? { id: 'u1' } : null } }) },
        from: () => ({
            select: () => chain(row),
            update: (values: unknown) => { update(values); return chain(changed); },
            delete: () => chain(changed),
        }),
    });
    return { update };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => { });
});

describe('/api/pets/[id]', () => {
    it('GET returns 200, 404 or 500', async () => {
        const request = new Request('http://localhost');
        mockSupabase();
        expect((await GET(request, context())).status).toBe(200);
        mockSupabase({ row: null });
        expect((await GET(request, context())).status).toBe(404);
        expect((await GET(request, context('not-an-id'))).status).toBe(404);
        mockSupabase({ error: { code: 'X' } });
        expect((await GET(request, context())).status).toBe(500);
    });

    it('PATCH changes only the given fields and refreshes the slug', async () => {
        const { update } = mockSupabase();
        expect((await patch('{"name":"Max","status":"adopted"}')).status).toBe(200);
        expect(update).toHaveBeenCalledWith(expect.objectContaining({
            pet_name: 'Max', breed: 'Labrador', mobile: '0900', status: 'adopted', slug: 'max-a1b2c3d4',
        }));
    });

    it('PATCH never changes the owner or id, and leaves the status alone unless asked', async () => {
        const { update } = mockSupabase();
        await patch('{"user_id":"someone","id":"x"}');
        expect(Object.keys(update.mock.calls[0][0])).not.toEqual(expect.arrayContaining(['user_id']));
        expect(update.mock.calls[0][0]).not.toHaveProperty('id');
        expect(update.mock.calls[0][0]).not.toHaveProperty('status');
    });

    it('PATCH can remove the photo', async () => {
        const { update } = mockSupabase({ row: { ...current, image_url: '/a.webp' } });
        await patch('{"image_url":""}');
        expect(update.mock.calls[0][0].image_url).toBeNull();
    });

    it.each(['{', '[]', 'null', '{"name":""}', '{"species":"Dragon"}', '{"status":"sold"}', '{"status":5}', '{"image_url":"javascript:alert(1)"}'])(
        'PATCH returns 400 for %s', async (body) => {
            const { update } = mockSupabase();
            expect((await patch(body)).status).toBe(400);
            expect(update).not.toHaveBeenCalled();
        });

    it('PATCH needs a signed-in owner or admin', async () => {
        mockSupabase({ signedIn: false });
        expect((await patch('{"name":"Max"}')).status).toBe(401);
        mockSupabase({ changed: null });
        expect((await patch('{"name":"Max"}')).status).toBe(403);
        mockSupabase({ row: null });
        expect((await patch('{"name":"Max"}')).status).toBe(404);
    });

    it('DELETE returns 200, 401, 403 or 404', async () => {
        const request = new Request('http://localhost', { method: 'DELETE' });
        mockSupabase();
        expect((await DELETE(request, context())).status).toBe(200);
        mockSupabase({ signedIn: false });
        expect((await DELETE(request, context())).status).toBe(401);
        mockSupabase({ changed: null });
        expect((await DELETE(request, context())).status).toBe(403);
        mockSupabase({ changed: null, row: null });
        expect((await DELETE(request, context())).status).toBe(404);
    });
});
