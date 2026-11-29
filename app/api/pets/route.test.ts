import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
    createServerSupabaseClient: mocks.createClient,
    createApiSupabaseClient: async () => {
        const client = await mocks.createClient();
        return { client, getUser: () => client.auth.getUser() };
    },
}));

import { GET, POST } from './route';

const URL_BASE = 'http://localhost/api/pets';
const validPet = { name: 'Coco', species: 'dog', breed: 'Aspin', age: '3 years' };

function post(body: string) {
    return POST(new Request(URL_BASE, { method: 'POST', body }));
}

function mockSupabase({ rows = [], error = null, userId = 'admin-1', isAdmin = true, roleError = null }: {
    rows?: unknown[];
    error?: unknown;
    userId?: string | null;
    isAdmin?: boolean;
    roleError?: unknown;
} = {}) {
    const inFilter = vi.fn();
    const insert = vi.fn();
    const list = {
        in: inFilter,
        then: (resolve: (value: unknown) => void) => resolve({ data: error ? null : rows, error }),
    };
    inFilter.mockReturnValue(list);
    insert.mockImplementation((row: unknown) => ({
        select: () => ({ single: async () => ({ data: error ? null : row, error }) }),
    }));
    mocks.createClient.mockResolvedValue({
        auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) },
        from: () => ({ select: () => ({ order: () => list }), insert }),
        rpc: async () => ({ data: roleError ? null : isAdmin, error: roleError }),
    });
    return { inFilter, insert };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => { });
});

describe('GET /api/pets', () => {
    it('returns 200 with every pet', async () => {
        const { inFilter } = mockSupabase({ rows: [{ id: '1' }, { id: '2' }] });
        const res = await GET(new Request(URL_BASE));
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ count: 2, data: [{ id: '1' }, { id: '2' }] });
        expect(inFilter).not.toHaveBeenCalled();
    });

    it('filters by status', async () => {
        const { inFilter } = mockSupabase();
        await GET(new Request(`${URL_BASE}?status=available`));
        expect(inFilter).toHaveBeenCalledWith('status', ['available']);
        await GET(new Request(`${URL_BASE}?status=available,urgent`));
        expect(inFilter).toHaveBeenLastCalledWith('status', ['available', 'urgent']);
    });

    it.each(['nope', '', 'available,nope'])('returns 400 for the status filter "%s"', async (status) => {
        expect((await GET(new Request(`${URL_BASE}?status=${status}`))).status).toBe(400);
    });

    it('returns 500 when the database fails', async () => {
        mockSupabase({ error: { code: 'PGRST205' } });
        const res = await GET(new Request(URL_BASE));
        expect(res.status).toBe(500);
        expect((await res.json()).error).toContain('supabase_setup.sql');
    });
});

describe('POST /api/pets', () => {
    it('returns 201 and stores an available pet', async () => {
        const { insert } = mockSupabase();
        const res = await post(JSON.stringify(validPet));
        expect(res.status).toBe(201);
        expect(insert).toHaveBeenCalledWith(expect.objectContaining({
            pet_name: 'Coco', animal_type: 'Dog', breed: 'Aspin', age: '3 years',
            status: 'available', user_id: 'admin-1',
        }));
        expect((await res.json()).data.slug).toMatch(/^coco-[a-f0-9]{8}$/);
    });

    it('takes the owner from the session and ignores user_id, id and status in the body', async () => {
        const { insert } = mockSupabase({ userId: 'real-user' });
        await post(JSON.stringify({ ...validPet, user_id: 'someone-else', id: 'x', status: 'adopted' }));
        const row = insert.mock.calls[0][0];
        expect(row.user_id).toBe('real-user');
        expect(row.status).toBe('available');
        expect(row.id).not.toBe('x');
    });

    it('accepts a numeric age and the `type` alias', async () => {
        const { insert } = mockSupabase();
        const res = await post(JSON.stringify({ name: 'Coco', type: 'small pet', breed: 'Rabbit', age: 1 }));
        expect(res.status).toBe(201);
        expect(insert.mock.calls[0][0]).toMatchObject({ animal_type: 'Small Pet', age: '1 year' });
    });

    it.each(['name', 'species', 'breed', 'age'])('returns 400 when %s is missing', async (field) => {
        const { insert } = mockSupabase();
        const res = await post(JSON.stringify({ ...validPet, [field]: undefined }));
        expect(res.status).toBe(400);
        expect((await res.json()).details).toContainEqual({ field, message: `${field} is required` });
        expect(insert).not.toHaveBeenCalled();
    });

    it.each([
        ['malformed JSON', '{ "name": '],
        ['an empty body', ''],
        ['an array', '[]'],
        ['null', 'null'],
        ['a blank name', JSON.stringify({ ...validPet, name: '   ' })],
        ['an unknown species', JSON.stringify({ ...validPet, species: 'Dragon' })],
        ['a negative age', JSON.stringify({ ...validPet, age: -1 })],
        ['a negative age string', JSON.stringify({ ...validPet, age: '-1 years' })],
        ['a non-string breed', JSON.stringify({ ...validPet, breed: 5 })],
        ['an unsafe image URL', JSON.stringify({ ...validPet, image_url: 'javascript:alert(1)' })],
        ['an over-long name', JSON.stringify({ ...validPet, name: 'x'.repeat(101) })],
        ['a NUL character', JSON.stringify({ ...validPet, name: 'a\0b' })],
    ])('returns 400 for %s', async (_label, body) => {
        mockSupabase();
        expect((await post(body)).status).toBe(400);
    });

    it('returns 401 and stores nothing without a sign-in', async () => {
        const { insert } = mockSupabase({ userId: null });
        expect((await post(JSON.stringify(validPet))).status).toBe(401);
        expect(insert).not.toHaveBeenCalled();
    });

    it('returns 403 and stores nothing for a normal member', async () => {
        const { insert } = mockSupabase({ userId: 'member-1', isAdmin: false });
        const res = await post(JSON.stringify(validPet));
        expect(res.status).toBe(403);
        expect((await res.json()).error).toContain('Only admins');
        expect(insert).not.toHaveBeenCalled();
    });

    it('stores nothing when the role cannot be checked', async () => {
        const { insert } = mockSupabase({ roleError: { code: 'XX000' } });
        expect((await post(JSON.stringify(validPet))).status).toBe(500);
        expect(insert).not.toHaveBeenCalled();
    });

    it('returns 403 when Row-Level Security refuses, 500 for other insert errors', async () => {
        mockSupabase({ error: { code: '42501' } });
        expect((await post(JSON.stringify(validPet))).status).toBe(403);
        mockSupabase({ error: { code: '23505' } });
        expect((await post(JSON.stringify(validPet))).status).toBe(500);
    });
});
