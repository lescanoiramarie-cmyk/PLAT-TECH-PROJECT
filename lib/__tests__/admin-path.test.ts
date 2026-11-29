import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_BOOTSTRAP, ADMIN_PENDING_CLASS, isAdminArea, rememberAdmin, toAdminPath } from '../admin-path';

describe('admins have no member view', () => {
    it.each(['/admin', '/admin/posts/1/edit', '/login', '/reset-password', '/auth/callback'])('%s stays open', (path) => {
        expect(isAdminArea(path)).toBe(true);
        expect(toAdminPath(path)).toBe(path);
    });

    it.each(['/', '/browse', '/administrator', '/loginx', '/community/a-post', '/messages'])('%s is a member page', (path) => {
        expect(isAdminArea(path)).toBe(false);
        expect(toAdminPath(path)).toMatch(/^\/admin(\/|$|\?)/);
    });

    it.each([
        ['/', '/admin'],
        ['/messages?conversation=c1', '/admin/messages?conversation=c1'],
        ['/messages?to=u1', '/admin/messages?to=u1'],
        ['/messages?support=1', '/admin/messages'],
        ['/community/my-post', '/admin/posts/my-post'],
        ['/community/write', '/admin/posts/new'],
        ['/community/edit/p1', '/admin/posts/p1/edit'],
        ['/community/my-posts', '/admin/posts?author=me'],
        ['/community/saved', '/admin/posts'],
        ['/pet/luna-b2c3d4e5', '/admin/listings?pet=luna-b2c3d4e5'],
        ['/list-pet', '/admin/listings?new=1'],
        ['/my-adoptions', '/admin/applications'],
        ['/my-adoptions/history', '/admin/history'],
        ['/profile/settings', '/admin/settings'],
        ['/profile/my-listings', '/admin/listings'],
        ['/user/alex', '/admin/users'],
        ['/store', '/admin/products'],
        ['/terms', '/admin/terms'],
        ['/privacy-policy', '/admin/privacy-policy'],
        ['/help', '/admin'],
    ])('%s leads to %s', (from, to) => expect(toAdminPath(from)).toBe(to));

    it('cannot be used to leave the site', () => {
        expect(toAdminPath('//evil.example/messages')).toMatch(/^\/admin/);
        expect(toAdminPath('/messages?to=' + encodeURIComponent('1&x=//evil'))).toBe('/admin/messages?to=1%26x%3D%2F%2Fevil');
    });
});

describe('hiding member pages before the role is loaded', () => {
    const run = () => { new Function(ADMIN_BOOTSTRAP)(); return document.documentElement.classList.contains(ADMIN_PENDING_CLASS); };
    afterEach(() => { rememberAdmin(false); document.documentElement.classList.remove(ADMIN_PENDING_CLASS); window.history.replaceState(null, '', '/'); });

    it('applies only in an admin\'s browser', () => {
        expect(run()).toBe(false);
        rememberAdmin(true);
        expect(run()).toBe(true);
        rememberAdmin(false);
        document.documentElement.classList.remove(ADMIN_PENDING_CLASS);
        expect(run()).toBe(false);
    });

    it('never hides the admin panel or the sign-in page', () => {
        rememberAdmin(true);
        for (const path of ['/admin/posts', '/login']) {
            window.history.replaceState(null, '', path);
            expect(run()).toBe(false);
        }
    });
});
