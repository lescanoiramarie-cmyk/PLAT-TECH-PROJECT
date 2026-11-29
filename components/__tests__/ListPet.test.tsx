import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ListPet from '@/views/ListPet';

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('@/components/pet-listing/PetListingForm', () => ({ default: () => <form aria-label="Pet form" /> }));
vi.mock('@/components/ui/ScrollReveal', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(cleanup);

describe('posting a pet', () => {
    it('shows the form to admins', () => {
        auth.value = { isAuthenticated: true, isAdmin: true, isLoading: false };
        render(<ListPet />);
        expect(screen.getByRole('form', { name: 'Pet form' })).toBeInTheDocument();
    });

    it.each([[true, 'Message the admins', '/messages?support=1'], [false, 'Sign In', '/login?redirect=/list-pet']])(
        'refuses everyone else (signed in: %s)', (isAuthenticated, label, href) => {
            auth.value = { isAuthenticated, isAdmin: false, isLoading: false };
            render(<ListPet />);
            expect(screen.queryByRole('form')).not.toBeInTheDocument();
            expect(screen.getByRole('heading', { name: 'Only admins can post a pet' })).toBeInTheDocument();
            expect(screen.getByRole('link', { name: label as string })).toHaveAttribute('href', href as string);
        });

    it('does not flash the form while the account is loading', () => {
        auth.value = { isAuthenticated: false, isAdmin: false, isLoading: true };
        render(<ListPet />);
        expect(screen.queryByRole('form')).not.toBeInTheDocument();
        expect(screen.queryByText('Only admins can post a pet')).not.toBeInTheDocument();
    });
});
