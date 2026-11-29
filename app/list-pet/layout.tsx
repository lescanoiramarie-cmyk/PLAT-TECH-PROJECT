import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'List a Pet for Adoption',
  description: 'For AmPawn admins: list a pet for adoption.',
  robots: { index: false },
};

export default function ListPetLayout({ children }: { children: React.ReactNode }) {
  return children;
}
