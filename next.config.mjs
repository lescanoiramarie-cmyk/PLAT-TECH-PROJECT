/** @type {import('next').NextConfig} */
const nextConfig = {
    env: {
        // Public address used in metadata and share links. Render provides
        // RENDER_EXTERNAL_URL, so nothing has to be typed in there.
        NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000',
    },
    compress: true,
    async redirects() {
        return [
            { source: '/about', has: [{ type: 'query', key: 'tab', value: 'store' }], destination: '/store', permanent: true },
            // The About Us page was removed.
            { source: '/about', destination: '/', permanent: false },
            { source: '/sponsors', destination: '/', permanent: false },
            { source: '/resources', destination: '/store', permanent: true },
            { source: '/pet-essentials', destination: '/store', permanent: true },
            { source: '/community', destination: '/', permanent: true },
            // The group feature was removed; old links still lead somewhere useful.
            { source: '/communities/:path*', destination: '/explore', permanent: false },
            { source: '/admin/groups', destination: '/admin', permanent: false },
            { source: '/admin/group-chat', destination: '/admin', permanent: false },
        ];
    },
    async headers() {
        return [
            {
                source: '/:path*.svg',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.jpg',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.jpeg',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.png',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.webp',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.gif',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.ico',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/:path*.woff2',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
                source: '/llms.txt',
                headers: [
                    { key: 'Content-Type', value: 'text/plain; charset=utf-8' },
                    { key: 'Cache-Control', value: 'public, max-age=3600' },
                ],
            },
            {
                source: '/sitemap.xml',
                headers: [
                    { key: 'Content-Type', value: 'application/xml' },
                    { key: 'Cache-Control', value: 'public, max-age=3600' },
                ],
            },
            {
                source: '/_next/static/:path*',
                headers: [
                    { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
                ],
            },
        ];
    },
    compiler: {
        removeConsole: process.env.NODE_ENV === "production" ? { exclude: ['error', 'warn'] } : false,
    },
    serverExternalPackages: ["html2canvas"],
    experimental: {
        optimizePackageImports: [
            "lucide-react",
            "framer-motion",
            "date-fns",
            "@supabase/supabase-js",
            "@supabase/ssr",
            "@tanstack/react-query",
            "@tiptap/react",
            "@tiptap/starter-kit",
            "@tiptap/pm",
            "@tiptap/extension-image",
            "@tiptap/extension-link",
            "@tiptap/extension-placeholder",
            "@radix-ui/react-dialog",
            "@radix-ui/react-tabs",
            "@radix-ui/react-tooltip",
        ],
    },
    images: {
        // Serve images as they are. Pet photos are already resized to WebP in the
        // browser before upload, and this keeps memory use low on Render's free plan.
        unoptimized: true,
    },
    poweredByHeader: false,
};

export default nextConfig;
