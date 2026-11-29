import type { Metadata } from 'next';
import CommunityWrite from '@/views/CommunityWrite';

export const metadata: Metadata = { title: 'Edit Post', robots: { index: false } };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <CommunityWrite key={id} postId={id} />;
}
