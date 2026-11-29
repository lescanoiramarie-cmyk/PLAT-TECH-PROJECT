import { describe, expect, it } from 'vitest';
import { filterPosts, sortPosts, toPostStatus, type AdminPost } from '../posts';

const post = (id: string, extra: Partial<AdminPost> = {}): AdminPost => ({
    id, title: `Post ${id}`, slug: id, status: 'published', tags: ['tips'], content_text: '', featured_image_url: null,
    like_count: 0, comment_count: 0, view_count: 0, is_pinned: false, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z',
    author_id: 'a', author_name: 'Ada', ...extra,
});
const posts = [
    post('1', { created_at: '2026-11-03T00:00:00Z', like_count: 1, tags: ['lost_found'] }),
    post('2', { created_at: '2026-11-02T00:00:00Z', like_count: 5, view_count: 9, is_pinned: true, content_text: 'A hidden word: zebra' }),
    post('3', { created_at: '2026-11-04T00:00:00Z', author_id: 'b', author_name: 'Ben', comment_count: 4 }),
];
const ids = (list: AdminPost[]) => list.map((item) => item.id).join('');
const all = { search: '', tag: 'all', show: 'all' };

describe('managing posts', () => {
    it('filters by text, author, tag and pin', () => {
        expect(ids(filterPosts(posts, all))).toBe('123');
        expect(ids(filterPosts(posts, { ...all, search: ' ZEBRA ' }))).toBe('2');
        expect(ids(filterPosts(posts, { ...all, search: 'ben' }))).toBe('3');
        expect(ids(filterPosts(posts, { ...all, search: 'lost found' }))).toBe('1');
        expect(ids(filterPosts(posts, { ...all, tag: 'tips' }))).toBe('23');
        expect(ids(filterPosts(posts, { ...all, show: 'pinned' }))).toBe('2');
        expect(ids(filterPosts(posts, { ...all, show: 'b' }))).toBe('3');
    });

    it('sorts without changing the list', () => {
        expect(ids(sortPosts(posts, 'newest'))).toBe('312');
        expect(ids(sortPosts(posts, 'oldest'))).toBe('213');
        expect(ids(sortPosts(posts, 'likes'))).toBe('213');
        expect(ids(sortPosts(posts, 'comments'))).toBe('312');
        expect(ids(sortPosts(posts, 'views'))).toBe('231');
        expect(ids(posts)).toBe('123');
    });

    it('treats an unknown status as a draft', () => {
        expect(toPostStatus('removed')).toBe('removed');
        expect(toPostStatus('something')).toBe('draft');
    });
});
