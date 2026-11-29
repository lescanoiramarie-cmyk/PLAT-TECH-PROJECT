import { Suspense } from 'react';
import type { Metadata } from 'next';
import SignupForm from './SignupForm';
import PawprintLoader from '@/components/ui/PawprintLoader';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Join AmPawn to apply for adoption, follow your applications, and find your next furry companion.',
};

export default function SignupPage() {
  return (
    <Suspense fallback={<PawprintLoader fullScreen size="lg" />}>
      <SignupForm />
    </Suspense>
  );
}
