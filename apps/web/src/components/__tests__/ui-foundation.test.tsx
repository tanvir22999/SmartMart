import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SiteHeader } from '../common/SiteHeader';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { Button } from '../ui/primitives';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

describe('UI foundation controls', () => {
  it('defaults reusable buttons to non-submit behavior and a 44px minimum height', () => {
    render(<Button>Action</Button>);
    const button = screen.getByRole('button', { name: 'Action' });

    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toContain('min-h-11');
    expect(button.className).toContain('min-w-11');
  });

  it('keeps the search editable when an initial value is provided without a change handler', () => {
    render(
      <LocaleProvider initialLocale="en">
        <SiteHeader searchValue="rice" />
      </LocaleProvider>,
    );
    const search = screen.getByRole('searchbox');

    fireEvent.change(search, { target: { value: 'tea' } });

    expect((search as HTMLInputElement).value).toBe('tea');
  });

  it('exposes translated mobile sign-in and navigation labels', () => {
    render(
      <LocaleProvider initialLocale="bn">
        <SiteHeader />
      </LocaleProvider>,
    );
    const navigation = screen.getByRole('navigation', { name: 'প্রধান নেভিগেশন' });
    const signInLinks = screen.getAllByRole('link', { name: 'সাইন ইন' });
    const mobileSignIn = signInLinks[1];

    expect(signInLinks).toHaveLength(2);
    expect(mobileSignIn.getAttribute('href')).toBe('/onboarding');
    expect(mobileSignIn.className).toContain('sm:hidden');
    expect(navigation.textContent).toContain('পণ্য');
    expect(screen.getByRole('link', { name: 'স্মার্টমার্ট হোম' })).not.toBeNull();
  });
});
