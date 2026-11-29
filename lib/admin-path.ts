/**
 * Admins work in the admin panel only; they have no member view. This maps every
 * member address (links, notifications, bookmarks) to its place in the panel.
 */

const ADMIN_AREA = ['/admin', '/login', '/signup', '/forgot-password', '/reset-password', '/auth'];

export function isAdminArea(pathname: string): boolean {
    return ADMIN_AREA.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** "/messages?conversation=1" becomes "/admin/messages?conversation=1", and so on. */
export function toAdminPath(target: string): string {
    const url = new URL(target, 'https://site.invalid');
    if (isAdminArea(url.pathname)) return target;

    const [, section, item, id] = url.pathname.split('/');
    const query = (from: string, to = from) => {
        const value = url.searchParams.get(from);
        return value ? `?${to}=${encodeURIComponent(value)}` : '';
    };
    switch (section) {
        case 'messages': return `/admin/messages${query('conversation') || query('to')}`;
        case 'community':
            if (!item || item === 'saved') return '/admin/posts';
            if (item === 'write') return '/admin/posts/new';
            if (item === 'my-posts') return '/admin/posts?author=me';
            if (item === 'edit') return id ? `/admin/posts/${id}/edit` : '/admin/posts';
            return `/admin/posts/${item}`;
        case 'pet': return item ? `/admin/listings?pet=${encodeURIComponent(item)}` : '/admin/listings';
        case 'list-pet': return '/admin/listings?new=1';
        case 'browse': case 'adopt-pets-in': return '/admin/listings';
        case 'my-adoptions': return item === 'history' ? '/admin/history' : '/admin/applications';
        case 'profile': return item === 'my-listings' ? '/admin/listings' : '/admin/settings';
        case 'user': return '/admin/users';
        case 'terms': return '/admin/terms';
        case 'privacy-policy': return '/admin/privacy-policy';
        case 'store': return '/admin/products';
        case 'explore': return '/admin/posts';
        default: return '/admin';
    }
}

// Remembers that an admin uses this browser, so that a member page is not shown
// for a moment before the role is loaded. It gives no rights: the database checks
// the role of every request.
const ADMIN_FLAG = 'ampawn-admin';
export const ADMIN_PENDING_CLASS = 'admin-pending';

export function rememberAdmin(isAdmin: boolean) {
    try {
        if (isAdmin) localStorage.setItem(ADMIN_FLAG, '1');
        else localStorage.removeItem(ADMIN_FLAG);
    } catch { /* Only the moment before the redirect looks different. */ }
}

// Runs before paint. The timeout makes sure that a page never stays hidden.
export const ADMIN_BOOTSTRAP = `(function(){try{var a=${JSON.stringify(ADMIN_AREA)},p=location.pathname,r=document.documentElement;if(localStorage.getItem('${ADMIN_FLAG}')==='1'&&!a.some(function(x){return p===x||p.indexOf(x+'/')===0})){r.classList.add('${ADMIN_PENDING_CLASS}');setTimeout(function(){r.classList.remove('${ADMIN_PENDING_CLASS}')},8000);}}catch(e){}})();`;
