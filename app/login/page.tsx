import { Suspense } from 'react';
import type { Metadata } from 'next';
import LoginForm from './LoginForm';
import PawprintLoader from '@/components/ui/PawprintLoader';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your AmPawn account to manage your messages and adoptions.',
};

export default function LoginPage() {
  return (
    <Suspense fallback={<PawprintLoader fullScreen size="lg" />}>
      <LoginForm />
    </Suspense>
  );
}
