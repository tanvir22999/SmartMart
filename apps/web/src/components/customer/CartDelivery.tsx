'use client';

import Link from 'next/link';
import type { CartGroupView, SavedAddress } from '../../lib/cart';
import { classifyQuote, deliveryMethodLabel, etaText } from '../../lib/cart-delivery';
import { formatPrice } from '../catalogue/CatalogueShell';

type Locale = 'bn' | 'en';
export type AddressListState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: SavedAddress[] };

function addressText(address: SavedAddress): string {
  return `${address.label ? `${address.label} · ` : ''}${address.recipient}, ${address.area}, ${address.district}`;
}

/** Saved-address picker for the cart. Uses the existing `/me/addresses` data; no address is invented. */
export function CartAddressPicker({ state, selectedId, disabled, locale, onSelect }: {
  state: AddressListState;
  selectedId: string;
  disabled: boolean;
  locale: Locale;
  onSelect: (addressId: string) => void;
}) {
  const bn = locale === 'bn';
  const t = (bangla: string, english: string) => (bn ? bangla : english);
  return (
    <section aria-labelledby="cart-address-heading" className="space-y-2 rounded-xl border border-border p-3">
      <h3 id="cart-address-heading" className="text-sm font-semibold">{t('ডেলিভারি ঠিকানা', 'Delivery address')}</h3>
      {state.status === 'loading' && <p role="status" className="text-xs text-muted">{t('ঠিকানা লোড হচ্ছে…', 'Loading your addresses…')}</p>}
      {state.status === 'error' && (
        <p role="alert" className="text-xs text-amber-900">{t('সংরক্ষিত ঠিকানা লোড করা যায়নি; ডেলিভারি কোটেশনের জন্য ঠিকানা বেছে নেওয়া যাবে না।', 'Could not load your saved addresses, so you cannot choose one for the delivery quote right now.')}</p>
      )}
      {state.status === 'ready' && state.items.length === 0 && (
        <p className="text-xs text-muted">
          {t('ডেলিভারি কোটেশনের জন্য একটি সংরক্ষিত ঠিকানা দরকার। ', 'A delivery quote needs a saved delivery address. ')}
          <Link href="/account/addresses" className="font-semibold underline">{t('ঠিকানা যোগ করুন', 'Add an address')}</Link>
        </p>
      )}
      {state.status === 'ready' && state.items.length > 0 && (
        <div className="space-y-1">
          <label htmlFor="cart-address-select" className="block text-xs font-medium">{t('ঠিকানা বেছে নিন', 'Choose an address')}</label>
          <select
            id="cart-address-select"
            value={selectedId}
            disabled={disabled}
            onChange={(event) => onSelect(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm disabled:opacity-60"
          >
            {selectedId === '' && <option value="" disabled>{t('একটি ঠিকানা বেছে নিন', 'Select an address')}</option>}
            {state.items.map((address) => (
              <option key={address.id} value={address.id}>
                {addressText(address)}{address.isDefault ? t(' (ডিফল্ট)', ' (default)') : ''}
              </option>
            ))}
          </select>
          <Link href="/account/addresses" className="text-xs underline">{t('ঠিকানা পরিচালনা করুন', 'Manage addresses')}</Link>
        </div>
      )}
    </section>
  );
}

/** Per-shop/branch delivery block. Shows only values the server returned. */
export function GroupDeliveryQuote({ group, locale }: { group: CartGroupView; locale: Locale }) {
  const bn = locale === 'bn';
  const t = (bangla: string, english: string) => (bn ? bangla : english);
  const quote = group.deliveryQuote;
  const state = classifyQuote(quote);
  const eta = etaText(quote, locale);
  const others = quote.availableMethods.filter((method) => method !== quote.selectedMethod);

  return (
    <div className="space-y-1 text-sm" data-testid="group-delivery-quote">
      <p className="text-xs text-muted">{t('শাখা:', 'Branch:')} {group.branchName}</p>
      {state.kind === 'priced' && quote.selectedMethod && (
        <>
          <p>
            <span className="font-medium">{deliveryMethodLabel(quote.selectedMethod, locale)}</span>
            {' · '}
            {state.pickup
              ? t('ডেলিভারি চার্জ নেই', 'No delivery charge')
              : <>{t('ডেলিভারি চার্জ:', 'Delivery charge:')} <strong>{quote.deliveryCharge === 0 ? t('৳0 (বিনামূল্যে)', '৳0 (free)') : formatPrice(quote.deliveryCharge ?? 0, locale)}</strong></>}
          </p>
          {eta && <p className="text-xs text-muted">{t('আনুমানিক সময়:', 'Estimated time:')} {eta}</p>}
          {!state.pickup && quote.freeDeliveryThreshold !== null && (
            <p className="text-xs text-muted">{bn
              ? `এই শপের পণ্যের উপমোট ${formatPrice(quote.freeDeliveryThreshold, locale)} হলে ডেলিভারি বিনামূল্যে`
              : `Free delivery when this shop’s items subtotal reaches ${formatPrice(quote.freeDeliveryThreshold, locale)}`}</p>
          )}
          {others.length > 0 && (
            <p className="text-xs text-muted">{t('অন্যান্য পদ্ধতি:', 'Other options:')} {others.map((method) => deliveryMethodLabel(method, locale)).join(', ')}</p>
          )}
        </>
      )}
      {state.kind === 'no-address' && (
        <p className="text-amber-900">{t('ডেলিভারি কোটেশন পেতে একটি সংরক্ষিত ঠিকানা বেছে নিন বা যোগ করুন।', 'Select or add a saved address to get a delivery quote.')}</p>
      )}
      {state.kind === 'no-zone' && (
        <p className="text-amber-900">{t('এই শাখা নির্বাচিত ঠিকানায় ডেলিভারি দেয় না, এবং পিকআপও পাওয়া যাচ্ছে না।', 'This branch does not deliver to the selected address, and pickup is not offered.')}</p>
      )}
      {state.kind === 'unavailable' && (
        <p className="text-amber-900">{t('এই শাখার ডেলিভারি চার্জ এখন পাওয়া যাচ্ছে না।', 'A delivery charge is not available for this branch right now.')}</p>
      )}
    </div>
  );
}
