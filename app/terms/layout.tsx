import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms and Conditions',
  description: 'Read the terms and conditions for using the Pawdoption platform.',
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
