import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TermsSection from '@/components/pet-listing/form-sections/TermsSection';
import { INITIAL_FORM_DATA } from '@/components/pet-listing/form-sections/types';

const auth = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
afterEach(() => { cleanup(); auth.isAdmin = true; });

const show = () => {
    const onChange = vi.fn();
    render(<TermsSection formData={{ ...INITIAL_FORM_DATA, agreeToTerms: true }} onCheckboxChange={onChange} />);
    return onChange;
};

describe('terms when a pet is added', () => {
    it.each([['Terms and Conditions', '/admin/terms'], ['Privacy Policy', '/admin/privacy-policy']])('opens the %s in a new tab inside the admin panel', (name, href) => {
        show();
        const link = screen.getByRole('link', { name: new RegExp(name) });
        expect(link).toHaveAttribute('href', href);
        expect(link).toHaveAttribute('target', '_blank');
    });

    it('does not change the checkbox when the link is clicked', async () => {
        const onChange = show();
        const link = screen.getByRole('link', { name: /Terms and Conditions/ });
        link.addEventListener('click', (event) => event.preventDefault());
        await userEvent.setup().click(link);
        expect(onChange).not.toHaveBeenCalled();
        expect(screen.getByRole('checkbox', { name: /Terms and Conditions/ })).toBeChecked();
    });

    it('still ticks by the box and by the text next to it', async () => {
        const onChange = show();
        const user = userEvent.setup();
        await user.click(screen.getByRole('checkbox', { name: /Privacy Policy/ }));
        expect(onChange).toHaveBeenLastCalledWith('agreeToPrivacyPolicy', true);
        await user.click(screen.getAllByText(/I agree to the/)[1]);
        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('uses the public pages for everyone else', () => {
        auth.isAdmin = false;
        show();
        expect(screen.getByRole('link', { name: /Terms and Conditions/ })).toHaveAttribute('href', '/terms');
    });
});
