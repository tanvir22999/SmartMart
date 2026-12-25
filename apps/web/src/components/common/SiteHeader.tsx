'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useLocale } from '../i18n/LocaleProvider';
import { Button, Input, PageContainer } from '../ui/primitives';

type HeaderVariant = 'marketplace' | 'seller' | 'auth' | 'admin';

interface SiteHeaderProps {
  variant?: HeaderVariant;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onSearchSubmit?: (value: string) => void;
  locationAction?: ReactNode;
}

export function SiteHeader({
  variant = 'marketplace',
  searchValue,
  onSearchChange,
  onSearchSubmit,
  locationAction,
}: SiteHeaderProps) {
  const { toggleLocale, messages, locale } = useLocale();
  const [localQuery, setLocalQuery] = useState(searchValue ?? '');
  const [menuOpen, setMenuOpen] = useState(false);
  const controlledSearch = searchValue !== undefined && onSearchChange !== undefined;
  const query = controlledSearch ? searchValue : localQuery;
  const showSearch = variant === 'marketplace';

  const items: Array<{ href: string; label: string; mobileOnly?: boolean }> = variant === 'admin'
    ? [
        { href: '/admin/dashboard', label: messages.common.navAdminDashboard },
        { href: '/admin/customers', label: messages.admin.customers },
        { href: '/admin/users', label: messages.common.navAdminUsers },
        { href: '/admin/audit-logs', label: messages.common.navAdminAudit },
        { href: '/admin/catalogue', label: messages.common.navAdminCatalogue },
        { href: '/onboarding', label: messages.common.navAdminVerification },
        { href: '/', label: messages.common.navMarketplace },
      ]
    : variant === 'seller'
    ? [
        { href: '/seller', label: messages.common.navSellerDashboard },
        { href: '/seller/listings', label: messages.common.navMyListings },
        { href: '/seller/inventory', label: messages.common.navInventory },
        { href: '/seller/sales', label: messages.common.navSellerSales },
        { href: '/seller/shop-hours', label: messages.common.navShopHours },
        { href: '/seller/delivery', label: messages.common.navDeliverySettings },
        { href: '/', label: messages.common.navMarketplace },
      ]
    : variant === 'auth'
      ? [
          { href: '/', label: messages.common.navHome },
          { href: '/search', label: messages.common.navProducts },
        { href: '/cart', label: locale === 'bn' ? 'কার্ট' : 'Cart' },
        ]
      : [
          { href: '/search', label: messages.common.navProducts },
          { href: '/cart', label: locale === 'bn' ? 'কার্ট' : 'Cart' },
          { href: '/compare', label: messages.common.navCompare },
          { href: '/onboarding', label: messages.common.navBecomeSeller },
          { href: '/onboarding', label: messages.common.signIn, mobileOnly: true },
        ];
  items.push({ href: '/account/profile', label: locale === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My account' });

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    if (onSearchSubmit) {
      event.preventDefault();
      onSearchSubmit(query.trim());
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 shadow-sm backdrop-blur">
      <a
        href="#page-content"
        className="sr-only z-50 rounded-lg bg-surface px-4 py-3 font-semibold text-brand-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:ring-2 focus:ring-brand-700"
      >
        {messages.common.skipToContent}
      </a>
      <PageContainer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3">
        <Link
          href="/"
          className="order-1 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-lg font-extrabold tracking-tight text-brand-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
          aria-label={messages.common.homeLabel}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-action text-lg text-white">S</span>
          <span>Smart<span className="text-brand-700">Mart</span></span>
        </Link>

        <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={toggleLocale}
            aria-label={messages.common.switchLang}
          >
            {messages.common.switchLang}
          </Button>
          {variant === 'marketplace' && (
            <Link
              href="/onboarding"
              className="hidden min-h-11 items-center rounded-xl bg-brand-action px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-action-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 sm:inline-flex"
            >
              {messages.common.signIn}
            </Link>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="md:hidden"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? messages.common.closeMenu : messages.common.openMenu}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span>
          </Button>
        </div>

        {showSearch && (
          <form
            action="/search"
            method="get"
            role="search"
            onSubmit={handleSearch}
            className="order-3 flex w-full min-w-0 gap-2 md:order-2 md:max-w-2xl md:flex-1"
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">{messages.common.searchLabel}</span>
              <Input
                type="search"
                name="q"
                value={query}
                onChange={(event) => {
                  setLocalQuery(event.target.value);
                  onSearchChange?.(event.target.value);
                }}
                placeholder={messages.common.searchPlaceholder}
                autoComplete="off"
              />
            </label>
            <Button type="submit" className="shrink-0">
              {messages.common.searchAction}
            </Button>
          </form>
        )}

        <nav
          id="primary-navigation"
          aria-label={messages.common.primaryNavigation}
          className={`${menuOpen ? 'block' : 'hidden'} order-4 w-full border-t border-border pt-2 md:block md:w-auto md:border-0 md:pt-0`}
        >
          <ul className="grid gap-1 md:flex md:items-center md:gap-1">
            {items.map((item) => (
              <li key={`${item.href}-${item.label}`}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted transition-colors hover:bg-brand-50 hover:text-brand-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 ${item.mobileOnly ? 'sm:hidden' : ''}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            {locationAction && <li className="flex items-center px-1 py-1">{locationAction}</li>}
          </ul>
        </nav>
      </PageContainer>
    </header>
  );
}
