import CommunityWrite from '@/views/CommunityWrite';

export default async function AdminEditPostPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <CommunityWrite key={id} postId={id} admin />;
}
