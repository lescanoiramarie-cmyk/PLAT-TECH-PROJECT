import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: [
                '/api/',
                '/profile/',
                '/admin/',
                '/login',
                '/signup',
                '/forgot-password',
                '/reset-password',
                '/messages',
                '/settings',
                '/list-pet',
                '/my-adoptions',
            ],
        },
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
