import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Join AmPawn to adopt a pet and connect with other animal lovers.',
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
