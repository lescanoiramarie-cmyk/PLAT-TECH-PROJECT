import type { Metadata } from 'next';
import MyAdoptions from '@/components/adoptions/MyAdoptions';

export const metadata: Metadata = {
    title: 'My Adoptions',
    description: 'Follow the progress of your adoption applications.',
    robots: { index: false },
};

export default function MyAdoptionsPage() {
    return <MyAdoptions view="status" />;
}
