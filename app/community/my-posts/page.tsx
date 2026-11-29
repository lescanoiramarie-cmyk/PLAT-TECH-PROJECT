import type { Metadata } from 'next';
import MyPosts from '@/components/community/MyPosts';

export const metadata: Metadata = {
    title: 'My Posts',
    description: 'View, edit and delete the posts you have shared.',
    robots: { index: false },
};

export default function MyPostsPage() {
    return <MyPosts />;
}
