import type { Metadata } from 'next';
import MyAdoptions from '@/components/adoptions/MyAdoptions';

export const metadata: Metadata = {
    title: 'Adoption History',
    description: 'Your completed, cancelled and closed adoption applications.',
    robots: { index: false },
};

export default function AdoptionHistoryPage() {
    return <MyAdoptions view="history" />;
}
