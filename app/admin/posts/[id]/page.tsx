import AdminPostView from './AdminPostView';

export default async function AdminPostPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <AdminPostView key={id} idOrSlug={decodeURIComponent(id)} />;
}
